/* LCNDA — 🗃 « Les archives qui parlent » : 🧾 le fisc et l'enregistrement (idées 1 déclaration de succession, 2 encadrer un décès, 4 tables, 6 comparer, 8 avant 1791, 23 enregistré à).
 * Des lectures ajoutées au registre (app-archives-parlent-core.js) ; sans navigateur : node tests/archives-essai.js. Serveur : lib/archives_fisc.php.
 * La table des décès elle-même : « 🧾 La mort vue par le fisc » (heritage-blocs-fisc.js) la lit déjà ; ici on y renvoie.
 * Lois relues : 22 frimaire an VII, articles 14, 15, 21 (testaments), 24 (délais des déclarations), 57 (quittance), 69 (taux). */
(function (root) {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const node = typeof module === 'object' && typeof require === 'function';
    const K = root.LCNDA_ARCHIVES_PARLENT || (typeof require === 'function' ? require('./app-archives-parlent-core.js') : null); if (!K) return;
    const {T, C, plural, date, dit, nf, et, an, arr, plat} = K;
    const enLivres = n => T(n < 2 ? '{n} livre' : '{n} livres', {ctx: 'monnaie', n: nf(n)}); // la monnaie, pas les livres à lire
    const AU = () => root.LCNDA_AUTREFOIS || (node ? require('./app-autrefois-engine.js') : null);
    const txt = v => String(v ?? '').replace(/\s+/g, ' ').trim();
    const num = v => (v === '' || v == null ? 0 : Number(v) || 0);
    const majNom = s => { const o = K.nom(s); return o.first && o.last ? K.nomAffiche(o) : txt(s); };
    const prenom = s => K.nom(s).first || txt(s);
    const M = d => (d?.m ? dit({y: d.y, m: d.m, prec: 'mois'}) : d ? String(d.y) : '');
    const plus = (d, o) => K.decaler(d, o);
    /** ce nom écrit, est-ce la personne de la fiche, son conjoint, ou quelqu'un d'autre ? */
    function qui(ecrit, ctx) {
        const c = K.cle(ecrit), m = p => p && K.cle(p.last) && K.cle(p.first) && c.includes(K.cle(p.last)) && c.includes(K.cle(p.first).split(' ')[0]);
        if (m(ctx.personne)) return {qui: 'moi'};
        const x = arr(ctx.personne?.conjoints).find(m); if (x) return {qui: x.id || 0, n: x.n};
        return {qui: 0, n: majNom(ecrit)};
    }
    const piste = (t, p) => ({a: 'piste', t, p});
    const lieuDe = ctx => (ctx.lieu?.id ? {id: ctx.lieu.id, n: ctx.lieu.n} : ctx.personne?.deces?.lieu_id ? {id: ctx.personne.deces.lieu_id, n: ctx.personne.deces.lieu} : undefined);
    const journee = (y, R) => { if (num(R.jour) > 0) return num(R.jour); const s = root.LCNDA_APP?.journalierWageSols?.(Math.min(y || 1850, 2001)); return s ? s / 20 : 0; };
    const argent = (francs, y) => { const a = AU(), s = a?.readSum(`${Math.round(francs)} francs`), w = s?.ok ? a.worth(s, y || 1850) : null; return w ? a.euroText(w.euros) : ''; };
    const FISC = {t: '🧾 La mort vue par le fisc', p: 'la ligne du mort dans la table du bureau, avec ses pistes', aller: {bloc: 'fisc'}};
    const L_FRIM = 'https://archive.org/details/collectioncompl07unkngoog';
    const FRIM = art => ({t: 'Loi du 22 frimaire an VII', art, url: L_FRIM, sur: true});

    /* ═════════ 1. la déclaration de succession ═════════ */
    const PART = [['', 'pas écrit'], ['enfant', 'son enfant'], ['petit', 'son petit-enfant'], ['frere', 'son frère ou sa sœur'], ['neveu', 'son neveu ou sa nièce'], ['conjoint', 'son mari ou sa femme'], ['autre', 'autre']];
    const frac = s => { const f = K.lireFraction(s); return f && f.n > 0 && f.n <= f.d ? f : null; };
    const val = f => (f ? f.n / f.d : 0);
    const moins = (a, b) => K.reduire(a.n * b.d - b.n * a.d, a.d * b.d);
    const ef = (f, R) => (R.pct === 'pourcent' ? `${nf(Math.round(val(f) * 1000) / 10)} %` : K.ecrireFraction(f));
    /** « Jean Durand » (prénom d'abord, comme dans le texte d'une déclaration) ou « Durand Jean » quand le premier mot est le nom du mort */
    function nomH(s, ctx) {
        const p = txt(s).split(' '); if (p.length < 2 || p.some(x => x.length > 1 && x === x.toUpperCase() && x !== x.toLowerCase())) return K.nom(s);
        const d = K.cle(ctx?.personne?.last || ''), avant = !!d && K.cle(p[0]) === d;
        return avant ? {last: p[0], first: p.slice(1).join(' ')} : {last: p[p.length - 1], first: p.slice(0, -1).join(' ')};
    }
    const heritiers = (v, ctx) => arr(v.her).map((l, i) => { const nom = txt(l.nom), o = nomH(nom, ctx); return {...l, id: l.id || i + 1, nom, f: frac(l.part), o, pre: o.first || o.last, maj: o.first ? K.nomAffiche(o) : nom, vivant: !ctx?.gens?.[l.qui?.id]?.cachee}; }).filter(l => l.nom);
    const enfantDit = h => h.lien === 'enfant' || h.lien === 'frere';
    const petitDit = h => h.lien === 'petit' || h.lien === 'neveu';
    /** les branches : un enfant vivant prend une part entière ; les petites parts, réunies par nom, font la part d'un enfant mort avant lui */
    function branches(v, ctx) {
        const H = heritiers(v, ctx).filter(h => h.f && h.lien !== 'conjoint');
        const direct = H.filter(enfantDit), sans = H.filter(h => !petitDit(h));
        const p = [...(direct.length ? direct : sans)].sort((a, b) => val(b.f) - val(a.f))[0]?.f || null;
        const B = [], reste = [];
        for (const h of H) { if (enfantDit(h) || (!petitDit(h) && p && val(h.f) >= val(p) - 1e-9)) B.push({l: [h], t: h.f, seul: true}); else reste.push(h); }
        let g = null;
        for (const n of [...new Set(reste.map(h => K.cle(h.o.last)))]) {
            const groupe = reste.filter(h => K.cle(h.o.last) === n);
            for (const h of groupe) {
                if (!g || (p && val(g.t) >= val(p) - 1e-9) || (g.nom !== n && p && val(K.somme([g.t, ...groupe.map(x => x.f)])) > val(p) + 1e-9)) B.push(g = {l: [], t: {n: 0, d: 1}, nom: n, seul: false});
                g.l.push(h); g.t = K.somme([g.t, h.f]); g.nom = n;
            }
        }
        return {H, B, p};
    }
    const sexeBranche = (b, ctx) => { const d = K.cle(ctx.personne?.last || ''); if (!d || !b.l.every(h => h.o.last)) return ''; return b.l.every(h => K.cle(h.o.last) === d) ? 'm' : b.l.every(h => K.cle(h.o.last) !== d) ? 'f' : ''; };
    const ordre = (B, R) => { const l = [...B]; if (R.ordre === 'part') l.sort((a, b) => val(b.t) - val(a.t)); if (R.ordre === 'nom') l.sort((a, b) => a.l[0].nom.localeCompare(b.l[0].nom, 'fr')); return l; };
    const delaiDe = (v, R) => ({europe: 8, amerique: 12, autre: 24}[v.ou] || num(R.delai) || 6);
    const coef = (v, R, y) => (R.calc === 'jamais' ? 0 : R.calc === '25' && v.terres && y > 1875 ? 25 : 20);
    function arbreDecl(v, ctx) {
        const R = ctx.R, {B} = branches(v, ctx); if (!B.length) return null;
        const court = h => (R.courts ? h.pre : h.maj);
        const max = Math.max(...B.map(x => val(x.t)));
        const coul = (b, s) => (R.couleurs === 'simple' ? '' : R.couleurs === 'parts' ? (val(b.t) >= max - 1e-9 ? 'prob' : '') : s);
        const petit = h => [ef(h.f, R), R.detail ? txt(h.metier) : '', R.detail ? txt(h.adresse) : ''].filter(Boolean).join(' · ');
        const mort = txt(R.mot_mort) || T('déjà mort');
        const br = ordre(B, R).map(b => (b.seul ? {t: court(b.l[0]), p: petit(b.l[0]), s: coul(b, 'sur')}
            : {t: sexeBranche(b, ctx) === 'f' ? T('une fille') : sexeBranche(b, ctx) === 'm' ? T('un fils') : T('un enfant'), p: mort, s: coul(b, 'mort'), enfants: b.l.map(h => ({t: court(h), p: petit(h), s: coul(b, 'sur')}))}));
        const m = date(v.mort), haut = {t: ctx.personne?.n || T('le défunt'), p: m ? T('décès en {y}', {y: String(m.y)}) : '', s: 'moi'};
        if (R.sens !== 'couche') return {forme: 'arbre', haut, branches: br};
        const lignes = br.flatMap((b, i) => (b.enfants ? b.enfants.map((e, j) => ({i, b: j ? null : b, e})) : [{i, b, e: null}]));
        return {forme: 'libre', w: 520, h: lignes.length * 56 + 6, svg: ({pc, boite, trait}) => {
            const y = k => 3 + k * 56, mid = y(0) + 24; let s = boite(2, y(0), 150, 48, haut, 'tete');
            lignes.forEach((x, k) => { if (x.b) s += pc(`lien:${k}`, T('Un trait de parenté'), trait(152, mid, 168, mid) + trait(168, mid, 168, y(k) + 24) + trait(168, y(k) + 24, 184, y(k) + 24)) + boite(184, y(k), 150, 48, x.b, 'branche');
                if (x.e) { const p = lignes.findIndex(z => z.i === x.i); s += pc(`petit:${k}`, T('Un trait de parenté'), trait(334, y(p) + 24, 350, y(p) + 24) + trait(350, y(p) + 24, 350, y(k) + 24) + trait(350, y(k) + 24, 366, y(k) + 24)) + boite(366, y(k), 150, 48, x.e, 'petit'); } });
            return s;
        }};
    }

    K.ajouter({
        cle: 'declaration', n: 1, ico: '📄', titre: 'Lire la déclaration de succession', famille: 'fisc',
        aide: 'La déclaration nomme les héritiers et leurs parts. Les parts redessinent la famille, même les enfants déjà morts.',
        plus: 'une seule page donne toute la fratrie, avec métiers et adresses', moins: 'il faut avoir trouvé le registre, rarement en ligne',
        pour: ['personne'], annees: [1791, 1968], mots: 'déclaration succession héritiers parts fraction usufruit revenu mutation décès série 3 Q',
        champs: [
            {k: 'decl', t: 'date', l: 'Date de la déclaration', ph: 'Ex. 28 juin 1824'},
            {k: 'mort', t: 'date', l: 'Mort le', ph: 'Ex. 9 janvier 1824'},
            {k: 'declarant', t: 'texte', l: 'Qui est venu déclarer', max: 120},
            {k: 'her', t: 'lignes', l: 'Les héritiers nommés', ajout: '＋ Un héritier', max: 30, large: true, def: [], neuf: () => ({}), cols: [
                {k: 'nom', t: 'texte', l: 'Nom', ph: 'Ex. Jean Durand', max: 120}, {k: 'part', t: 'texte', l: 'Sa part', ph: 'Ex. 1/3', max: 12},
                {k: 'lien', t: 'choix', l: 'Son lien avec le mort', vide: true, choix: PART},
                {k: 'mineur', t: 'case', l: SENS('Mineur', 'minor')}, {k: 'metier', t: 'texte', l: 'Métier', max: 80, plus: true}, {k: 'adresse', t: 'texte', l: 'Demeure', max: 120, plus: true}, {k: 'qui', t: 'personne', l: 'Sa fiche', plus: true},
            ]},
            {k: 'rev', t: 'nombre', l: 'Revenu par an, en francs', min: 0, max: 1e7},
            {k: 'usuf', t: 'choix', l: 'Usufruit du mari ou de la femme', vide: true, choix: [['', 'pas écrit'], ['quart', 'un quart'], ['moitie', 'la moitié'], ['tout', 'la totalité']]},
            {k: 'conj', t: 'texte', l: 'Nom du mari ou de la femme', si: v => !!v.usuf, max: 120},
            {k: 'biens', t: 'lignes', l: 'Les biens nommés', plus: true, ajout: '＋ Un bien', max: 40, large: true, def: [], neuf: () => ({}), cols: [{k: 'bien', t: 'texte', l: 'Le bien', ph: 'Ex. une maison au Mas', max: 200}, {k: 'rev', t: 'nombre', l: 'Revenu, en francs', min: 0, max: 1e7}]},
            {k: 'ou', t: 'choix', l: 'Où a eu lieu la mort ?', plus: true, def: 'france', choix: [['france', 'en France'], ['europe', 'ailleurs en Europe'], ['amerique', 'en Amérique'], ['autre', 'en Afrique ou en Asie']]},
            {k: 'terres', t: 'case', l: 'Surtout des terres', plus: true},
            {k: 'inv', t: 'nombre', l: 'Total de l’inventaire après décès, en francs', plus: true, min: 0, max: 1e8},
        ],
        exemple: () => ({decl: '28 juin 1824', mort: '9 janvier 1824', declarant: 'Jean Durand', her: [{nom: 'Jean Durand', part: '1/3', metier: 'laboureur', adresse: 'au Mas'}, {nom: 'Marie Lacombe', part: '1/3'}, {nom: 'Pierre Durand', part: '1/6', mineur: true}, {nom: 'Anne Durand', part: '1/6', mineur: true}], rev: 70}),
        exempleCtx: () => ({personne: {id: 0, first: 'Léonard', last: 'DURAND', gender: 'male', naissance: {y: 1755}, deces: {y: 1824, date: '9 janvier 1824'}}, lieu: {id: 0, n: 'Le Mas'}}),
        remplir: ctx => {
            const p = ctx.personne, c = arr(p?.conjoints)[0];
            return {mort: p?.deces?.date || '', conj: c?.n || '', her: arr(p?.enfants).filter(e => !e.deces?.y || !p.deces?.y || e.deces.y >= p.deces.y).slice(0, 30).map(e => ({nom: e.n, part: '', lien: 'enfant', qui: {id: e.id, n: e.n}}))};
        },
        registre: (v, ctx) => {
            const H = heritiers(v, ctx); if (!H.length && !txt(v.decl)) return null; const m = date(v.mort), qd = date(v.decl);
            const liste = H.map(h => `${h.nom}${h.part ? `, [[${T('pour {p}', {p: h.part})}]]` : ''}`).join(' ; ') || '…';
            let t = T('Du {d}. Comparaît {qui}, pour la succession de {mort}, décès le {m}. Héritiers : {liste}.', {d: qd ? dit(qd) : '…', qui: txt(v.declarant) || '…', mort: ctx.personne?.n || '…', m: m ? dit(m) : '…', liste});
            if (num(v.rev)) t += ` [[${T('{n} francs de revenu', {n: nf(num(v.rev))})}]].`;
            return {titre: T('Registre des déclarations de successions'), texte: t};
        },
        dessin: (v, ctx) => {
            const R = ctx.R; if (R.dessin === 'aucun') return null;
            const a = arbreDecl(v, ctx); if (!a) return null;
            const {H} = branches(v, ctx), l = {forme: 'barres', titre: T('Les parts'), l: H.map(h => ({t: R.courts ? h.pre : h.maj, v: Math.round(val(h.f) * 1000), vt: ef(h.f, R), s: R.couleurs === 'simple' ? '' : 'sur'}))};
            return R.dessin === 'liste' ? l : R.dessin === 'deux' ? [a, l] : a;
        },
        lire(v, ctx) {
            const R = ctx.R, D = ctx.personne, nom = ctx.nom, l = [], H = heritiers(v, ctx), {B, p} = branches(v, ctx), m = date(v.mort), qd = date(v.decl);
            if (txt(v.mort) && !m) l.push(C('att', 'date-mort', T('Je ne lis pas la date de la mort'), K.pasDate(v.mort)));
            if (txt(v.decl) && !qd) l.push(C('att', 'date-decl', T('Je ne lis pas la date de la déclaration'), K.pasDate(v.decl)));
            if (qd && qd.y < 1791) l.push(C('att', 'avant', T('Pas de déclaration avant 1791'), T('L’enregistrement commence en 1791. Avant, c’est le centième denier.'), {actions: [{a: 'lire', cle: 'avant1791', t: T('Lire avant 1791'), v: {an: qd.y, q: 'centieme'}}]}));
            for (const h of H) if (txt(h.part) && !h.f) l.push(C('att', `part-${h.id}`, T('Je ne lis pas la part « {x} »', {x: K.court(h.part, 20)}), T('Écris une fraction comme 1/3 ou 1/12. Elle ne peut pas dépasser le tout.')));
            const sansPart = H.filter(h => !txt(h.part) && h.lien !== 'conjoint');
            if (!B.length) l.push(C('att', 'aucune', T('Aucune part écrite'), T('Recopie au moins une part : sans elles, impossible de compter les enfants.')));
            const G = B.filter(b => !b.seul), n = B.length, viv = n - G.length, collat = H.length > 0 && H.every(h => ['frere', 'neveu', 'conjoint'].includes(h.lien));
            const prop = arr(R.propose), comptes = k => (collat ? plural(k, 'héritier', 'héritiers') : plural(k, 'enfant', 'enfants'));
            if (B.length) {
                const act = [];
                if (prop.includes('fiches') && !collat) for (const b of B.filter(x => x.seul)) { const h = b.l[0]; if (!h.vivant) continue; if (h.qui?.id) { if (D?.id && !arr(D.enfants).some(e => e.id === h.qui.id)) act.push({a: 'lien', de: 'moi', avec: h.qui.id, lien: 'child', t: T('Relier {x} à {nom}', {x: h.nom, nom})}); } else if (h.o.first) act.push({a: 'personne', de: 'moi', lien: 'child', first: h.o.first, last: h.o.last, t: T('Ajouter {x}', {x: h.maj})}); }
                const parts = G.map(b => (b.l.length > 1 ? T('{x} se partagent {p} : la part d’un enfant déjà mort.', {x: et(b.l.map(h => h.pre)), p: ef(b.t, R)}) : T('{x} a {p} : moins que les autres, sans doute la part d’un enfant déjà mort.', {x: b.l[0].pre, p: ef(b.t, R)})));
                const genre = G.map(b => { const s = sexeBranche(b, ctx), nm = b.l[0].o.last.toUpperCase(); return s === 'm' ? T('Leur nom est {n} : c’était un fils.', {n: nm}) : s === 'f' ? T('Leur nom est {n} : c’était une fille, mariée à un {n}.', {n: nm}) : ''; }).filter(Boolean);
                const phr = G.length ? [...parts, ...genre].join(' ') : n > 1 ? T('Chacun a la même part, {p} : aucun n’était mort en laissant des enfants.', {p: ef(p, R)}) : T('Une seule part écrite : un enfant unique, ou les autres ne sont pas recopiés.');
                const titre = collat ? T('Ses frères et sœurs héritent : {n}', {n}) : G.length ? T('{n} enfants, et pas {v}', {n, v: viv}) : comptes(n);
                l.push(C('prob', 'enfants', titre, phr, {preuve: H.filter(h => h.f).map(h => `${h.pre} ${K.ecrireFraction(h.f)}`).join(', '), actions: [...act.slice(0, 8), ...(!collat && D?.id && arr(D.enfants).length < n ? [piste(T('L’enfant qui manque à {nom}', {nom}), T('La déclaration montre {n} enfants, ton arbre {a}.', {n, a: arr(D.enfants).length}))] : [])]}));
                G.forEach((b, i) => l.push(C('voir', `mort-${i + 1}`, T('Qui est l’enfant déjà mort, parent de {x} ?', {x: et(b.l.map(h => h.pre))}), T('Son décès est à chercher avant celui de {nom}, avec son mariage.', {nom}), {actions: [
                    piste(T('Un enfant de {nom} déjà mort', {nom}), T('Parent de {x}. Cherche son mariage et son décès.', {x: et(b.l.map(h => h.maj))})), {a: 'regarde', acte: 'death', y1: m ? m.y - 30 : 1791, y2: m?.y || qd?.y || 1900, lieu: lieuDe(ctx)}]})));
                const tot = K.somme(B.map(b => b.t));
                if (tot.n === tot.d) l.push(C(sansPart.length ? 'att' : 'sur', 'total', sansPart.length ? T('Les parts font le tout, mais {x} n’en a pas', {x: et(sansPart.map(h => h.pre))}) : T('Personne n’est oublié'), sansPart.length ? T('Relis la page : sa part manque, ou cette personne n’hérite pas.') : T('Les parts font bien le tout.')));
                else if (val(tot) > 1) l.push(C('att', 'total', T('Une part est mal lue'), T('Ensemble, elles font {t} : plus que le tout. Relis les chiffres.', {t: ef(tot, R)})));
                else {
                    const reste = moins({n: 1, d: 1}, tot), bad = G.find(b => p && val(b.t) < val(p) - 1e-9), k = p ? val(reste) / val(p) : 0;
                    l.push(C('att', 'total', T('Il manque {t}', {t: ef(reste, R)}), sansPart.length ? T('{x} : la part n’est pas recopiée.', {x: et(sansPart.map(h => h.pre))}) : bad ? T('Quelqu’un n’est pas recopié dans la branche de {x}.', {x: et(bad.l.map(h => h.pre))})
                        : k && Math.abs(k - Math.round(k)) < 1e-9 ? (Math.round(k) === 1 ? T('C’est la part d’un autre enfant, ou de ses enfants. Relis la page.') : T('C’est la part de {n} autres enfants, ou des leurs. Relis la page.', {n: Math.round(k)})) : T('Quelqu’un n’est pas recopié, ou une part est mal lue.')));
                }
            }
            if (m && qd) {
                const mo = K.mois(m, qd), lim = delaiDe(v, R);
                if (mo == null) l.push(C('voir', 'delai', T('Délai à compter'), T('Écris les deux dates avec le mois.')));
                else if (mo < 0) l.push(C('att', 'delai', T('Déclarée avant la mort ?'), T('Une des deux dates est mal lue.')));
                else if (mo > lim || (mo === lim && m.d && qd.d && qd.d > m.d)) l.push(C('voir', 'delai', T('Déclarée en retard'), T('Il fallait la faire dans les {n} mois. Regarde la marge : une amende y est parfois écrite, avec la raison.', {n: lim}), {preuve: T('déclarée le {d}, décès le {m}', {d: dit(qd), m: dit(m)})}));
                else l.push(C('sur', 'delai', T('Déclarée à temps'), T('La loi donnait {n} mois après la mort.', {n: lim}), {preuve: T('déclarée le {d}, décès le {m}', {d: dit(qd), m: dit(m)})}));
            } else l.push(C('voir', 'delai', T('Il manque une date'), T('La date de la mort et celle de la déclaration disent si le délai a été tenu.')));
            if (m && D?.deces?.y) { if (D.deces.y !== m.y) l.push(C('att', 'fiche', T('Sa fiche dit un décès en {y}', {y: String(D.deces.y)}), T('La déclaration dit {m}. L’une des deux se trompe, ou c’est un homonyme.', {m: dit(m)}), {actions: [{a: 'question', t: T('Deux dates pour la mort de {nom}', {nom})}]})); }
            else if (m && prop.includes('deces')) l.push(C('sur', 'deces', T('Décès le {m}', {m: dit(m)}), T('La déclaration le dit : sa fiche n’a pas encore de date.'), {preuve: T('déclaration'), actions: [{a: 'evt', qui: 'moi', tag: 'DEAT', date: txt(v.mort)}]}));
            if (qd && H.length && prop.includes('vivant')) {
                const act = [];
                for (const h of H.filter(x => x.vivant).slice(0, 6)) {
                    act.push({a: 'evt', qui: h.qui?.id || 0, n: h.maj, tag: 'RESI', date: txt(v.decl), p: [txt(h.adresse), T('en vie le jour de la déclaration')].filter(Boolean).join(' · ')});
                    if (prop.includes('metier') && txt(h.metier)) act.push({a: 'evt', qui: h.qui?.id || 0, n: h.maj, tag: 'OCCU', date: txt(v.decl), p: txt(h.metier)});
                }
                if (act.length) l.push(C('sur', 'vivants', T('Vivants le {d}', {d: dit(qd)}), T('Chaque héritier nommé était en vie ce jour-là.'), {preuve: et(H.map(h => h.pre)), actions: act.slice(0, 12)}));
            }
            const min = H.filter(h => h.mineur);
            if (min.length && qd) l.push(C('prob', 'mineurs', T('Pas 21 ans en {y} : {x}', {y: String(qd.y), x: et(min.map(h => h.pre))}), T('Moins de 21 ans ce jour-là, donc une naissance après {y}. Un tuteur a sans doute été nommé avec le conseil de famille.', {y: String(qd.y - 22)}), {actions: [{a: 'lire', cle: 'conseil', t: T('Lire le conseil de famille'), v: {}}, piste(T('Le conseil de famille des mineurs de {nom}', {nom}), T('À la justice de paix du canton, après le décès.'))]}));
            if (v.usuf) {
                const q = {quart: {n: 1, d: 4}, moitie: {n: 1, d: 2}, tout: {n: 1, d: 1}}[v.usuf], c = txt(v.conj) || T('le mari ou la femme');
                l.push(C('prob', 'usufruit', T('L’usufruit, compté à part'), T('{c} garde la jouissance de {p} des biens sa vie durant. La propriété reste aux héritiers : leurs parts ne changent pas.', {c, p: ef(q, R)}) + (num(v.rev) ? ' ' + T('Cela fait {n} francs de revenu par an.', {n: nf(Math.round(num(v.rev) * val(q)))}) : ''), {preuve: T('usufruit')}));
            }
            const y = m?.y || qd?.y || 0, c = coef(v, R, y);
            if (c && num(v.rev)) {
                const tot = num(v.rev) * c, auj = argent(tot, y);
                l.push(C('prob', 'valeur', T('{n} francs, à peu près', {n: nf(tot)}), T('{r} francs par an, comptés {c} fois.', {r: nf(num(v.rev)), c}) + ' ' + (y && y < 1901 ? T('Avant 1901, les dettes n’étaient pas retirées.') : T('Les dettes ont pu être retirées.')) + (auj ? ' ' + T('Cela fait {e} d’aujourd’hui.', {e: auj}) : ''), {preuve: T('{n} francs de revenu', {n: nf(num(v.rev))})}));
                if (num(v.inv)) { const ec = num(v.inv) - tot; l.push(C('voir', 'inventaire', T('L’inventaire dit {n} francs', {n: nf(num(v.inv))}), ec > 0 ? T('{n} francs de plus : les meubles et les créances s’ajoutent aux terres.', {n: nf(ec)}) : ec < 0 ? T('{n} francs de moins : l’inventaire ne compte pas les mêmes biens. Compare bien par bien.', {n: nf(-ec)}) : T('Le même total que la déclaration.'))); }
            }
            const noms = ordre(B, R).map(b => (b.seul ? b.l[0].pre : collat ? T('les enfants d’un frère ou d’une sœur, {x}', {x: et(b.l.map(h => h.pre))}) : sexeBranche(b, ctx) === 'm' ? T('un fils déjà mort, parent de {x}', {x: et(b.l.map(h => h.pre))}) : sexeBranche(b, ctx) === 'f' ? T('une fille déjà morte, mère de {x}', {x: et(b.l.map(h => h.pre))}) : T('un enfant déjà mort, parent de {x}', {x: et(b.l.map(h => h.pre))})));
            const V = {nom, m: m ? dit(m) : '', n: comptes(n), x: et(noms)};
            return {conclusions: l, phrase: !B.length ? '' : m ? T('{nom} (décès le {m}) a eu au moins {n} : {x}.', V) : T('{nom} a eu au moins {n} : {x}.', V)};
        },
        sources: [FRIM('article 24 : six mois pour déclarer, huit en Europe hors de France, un an en Amérique, deux ans en Afrique ou en Asie'), FRIM('articles 14 et 15 : la valeur des biens, sans retirer les dettes'), {t: 'Loi du 21 juin 1875 : les terres comptées 25 fois le revenu', sur: false}, {t: 'Loi du 25 février 1901 : les dettes retirées', sur: false}],
        deja: [{t: '🏠 Héritages et successions', p: 'garde les biens et qui les reçoit', aller: {liste: 'successions'}}, FISC, {t: '⚖️ Droit et parts', p: 'la loi de l’époque sur les parts', aller: {module: 'successoral'}}, {t: '🪙 Convertisseur d’autrefois', p: 'une idée de la somme aujourd’hui', aller: {outil: 'monnaies'}}],
        reglages: [
            {k: 'dessin', t: 'choix', l: 'Le dessin', def: 'arbre', choix: [['arbre', 'le petit arbre', '✓ on voit les branches · ✗ serré avec beaucoup d’héritiers'], ['liste', 'la liste des parts', '✓ lisible même à vingt · ✗ on ne voit pas les branches'], ['deux', 'les deux', '✓ tout y est · ✗ plus long à faire défiler'], ['aucun', 'aucun dessin', '✓ tient en une page · ✗ la famille se voit moins']]},
            {k: 'sens', t: 'choix', l: 'L’arbre', def: 'debout', choix: [['debout', 'debout', '✓ comme un arbre · ✗ serré au téléphone'], ['couche', 'couché', '✓ les noms longs tiennent · ✗ plus haut']]},
            {k: 'pct', t: 'choix', l: 'Les parts en', def: 'fraction', choix: [['fraction', 'fractions', '✓ comme dans l’acte · ✗ se comparent mal'], ['pourcent', 'pourcentages', '✓ se comparent d’un coup d’œil · ✗ arrondis']]},
            {k: 'mot_mort', t: 'texte', l: 'Tes mots pour « déjà mort »', def: '', ph: 'déjà mort', max: 40},
            {k: 'ordre', t: 'choix', l: 'Ordre des branches', def: 'page', choix: [['page', 'comme sur la page', '✓ fidèle au registre · ✗ branches mêlées'], ['part', 'la plus grosse part d’abord', '✓ les vivants en tête · ✗ change l’ordre écrit'], ['nom', 'par nom', '✓ facile à retrouver · ✗ change l’ordre écrit']]},
            {k: 'couleurs', t: 'choix', l: 'Couleurs des parts', def: 'etats', choix: [['etats', 'bleu vivant, noir mort', '✓ on voit qui manque · ✗ chargé'], ['parts', 'la plus grosse part en bleu', '✓ on voit qui reçoit le plus · ✗ les morts se voient moins'], ['simple', 'noir et blanc', '✓ s’imprime bien · ✗ rien ne ressort']]},
            {k: 'courts', t: 'case', l: 'Noms courts (prénom seul)', def: false},
            {k: 'detail', t: 'case', l: 'Montrer le métier et la demeure de chaque héritier', def: true},
            {k: 'propose', t: 'cases', l: 'Ce que l’app propose d’ajouter à l’arbre', def: ['fiches', 'vivant', 'metier', 'deces'], choix: [['fiches', 'les fiches et les liens', '✓ la fratrie se complète · ✗ à relire un par un'], ['vivant', 'vivant ce jour-là', '✓ une date de plus pour chacun · ✗ un fait de plus par fiche'], ['metier', 'le métier', '✓ daté · ✗ parfois vague'], ['deces', 'la date de la mort', '✓ sûre · ✗ sans le lieu']]},
            {k: 'delai', t: 'nombre', l: 'Le délai normal pour déclarer (décès en France)', def: 6, min: 1, max: 36, unite: 'mois', regle: true},
            {k: 'calc', t: 'choix', l: 'Calculer la valeur', def: '20', regle: true, choix: [['20', '20 fois le revenu', '✓ la règle de l’an VII · ✗ moins juste après 1875'], ['25', '25 fois pour des terres après 1875', '✓ suit la loi de 1875 · ✗ à vérifier sur la page'], ['jamais', 'jamais', '✓ rien d’estimé · ✗ aucune idée de la somme']]},
        ],
        enplus: [
            {k: 'heritages', i: '🏠', t: 'Ranger les biens dans « Héritages des ancêtres »', si: (v, ctx) => heritiers(v, ctx).length > 0, faire: async (v, ctx, api) => {
                const H = heritiers(v, ctx), D = ctx.personne;
                const biens = arr(v.biens).filter(b => txt(b.bien)), goods = (biens.length ? biens : num(v.rev) ? [{bien: T('Les biens déclarés'), rev: v.rev}] : []).map(b => ({kind: 'other', label: txt(b.bien), value_amount: num(b.rev) || null, value_unit: num(b.rev) ? 'franc' : '', value_text: num(b.rev) ? T('{n} francs de revenu', {n: nf(num(b.rev))}) : ''}));
                const body = {kind: 'declaration', title: T('Déclaration de succession de {nom}', {nom: ctx.nom}), date_text: txt(v.decl), cote: ctx.src?.cote || '',
                    people: {main: D?.id ? D.id : {txt: ctx.nom}, people: H.map(h => ({...(h.qui?.id ? {id: h.qui.id} : {txt: h.maj}), primary: true, role: h.f ? K.ecrireFraction(h.f) : ''}))}, goods};
                let id = 0; const poser = async () => { const r = await api.post('save_succession', body); id = r?.result?.id || r?.id; };
                await poser(); api.undoToast(T('Rangé dans « Héritages des ancêtres »'), {undo: async () => { await api.post('delete_succession', {id}); }, redo: poser});
                return {titre: T('Héritages des ancêtres'), texte: T('L’acte est rangé. Son dessin de partage se fait tout seul.'), lignes: [{t: T('Voir « Héritages et successions »'), actions: [{a: 'aller', liste: 'successions', t: T('Ouvrir')}]}]};
            }},
            {k: 'vivants', i: '👥', t: 'Chaque héritier : vivant ce jour-là, avec son métier et sa demeure', si: (v, ctx) => !!date(v.decl) && heritiers(v, ctx).length > 0, faire: async (v, ctx) => ({
                titre: T('Ce jour-là, le {d}', {d: dit(date(v.decl))}), lignes: heritiers(v, ctx).filter(h => h.vivant).map(h => ({t: h.maj, p: [txt(h.metier), txt(h.adresse)].filter(Boolean).join(' · '), degre: 'sur', person_id: h.qui?.id || 0, actions: [
                    ...(h.qui?.id || !h.o.first || h.lien === 'autre' ? [] : [{a: 'personne', de: 'moi', lien: h.lien === 'conjoint' ? 'spouse' : 'child', first: h.o.first, last: h.o.last, metier: txt(h.metier)}]),
                    {a: 'evt', qui: h.qui?.id || 0, n: h.maj, tag: 'RESI', date: txt(v.decl), p: [txt(h.adresse), T('en vie le jour de la déclaration')].filter(Boolean).join(' · ')},
                    ...(txt(h.metier) ? [{a: 'evt', qui: h.qui?.id || 0, n: h.maj, tag: 'OCCU', date: txt(v.decl), p: txt(h.metier)}] : [])]}))})},
            {k: 'usufruit', i: '🔑', t: 'La part en usufruit, comptée à part', faire: async (v, ctx, api) => {
                if (!v.usuf) { api.valeurs({usuf: 'moitie', conj: arr(ctx.personne?.conjoints)[0]?.n || ''}); return {titre: T('Usufruit'), texte: T('Choisis dans « Usufruit du mari ou de la femme » ce que dit la déclaration.')}; }
                const q = {quart: .25, moitie: .5, tout: 1}[v.usuf], c = txt(v.conj) || T('le mari ou la femme'), r = num(v.rev);
                return {titre: T('Qui a quoi'), lignes: [{t: c, p: r ? T('jouissance : {n} francs de revenu par an, sa vie durant', {n: nf(Math.round(r * q))}) : T('jouissance des biens, sa vie durant')},
                    ...heritiers(v, ctx).filter(h => h.f && h.lien !== 'conjoint').map(h => ({t: h.maj, p: T('propriété : {p}', {p: ef(h.f, ctx.R)}), person_id: h.qui?.id || 0}))]};
            }},
            {k: 'inventaire', i: '📋', t: 'Comparer avec l’inventaire après décès', si: (v, ctx) => !!ctx.personne?.id, faire: async (v, ctx, api) => {
                const r = await api.demander('declaration_inventaire', {id: ctx.personne.id}), y = an(v.mort);
                return {titre: T('Les inventaires après décès de {nom}', {nom: ctx.nom}), vide: T('Aucun inventaire noté pour cette personne.'), lignes: arr(r?.lignes).map(x => ({t: T('Inventaire du {d}', {d: x.date || '?'}), p: [x.notaire, T('total : {n}', {n: `${nf(x.total)} ${x.monnaie}`}), x.dettes ? T('dettes : {n}', {n: nf(x.dettes)}) : '', num(v.rev) ? T('déclaration : {n} francs', {n: nf(num(v.rev) * (coef(v, ctx.R, y) || 20))}) : ''].filter(Boolean).join(' · '),
                    actions: [{a: 'aller', liste: 'probates', t: T('Ouvrir les inventaires')}, ...(x.monnaie === 'franc' ? [{a: 'moi', i: '⤵', t: T('Reprendre ce total'), faire: async (v2, c2, a2) => a2.valeurs({inv: x.total})}] : [])]}))};
            }},
        ],
        revue: {t: 'Les successions dont la déclaration est à chercher', aide: 'Les morts de 1791 à 1968 qui ont des enfants, sans déclaration notée.'},
        outils: {branches},
    });

    /* ═════════ 2. encadrer un décès inconnu (ou une naissance, un mariage) ═════════ */
    const vols = v => arr(v.vols).map((x, i) => ({...x, id: x.id || i + 1, de: num(x.de), a: num(x.a) || num(x.de)})).filter(x => x.de && x.a >= x.de && x.a - x.de < 200);
    const bornes = v => ({de: num(v.de), a: num(v.a)});
    const volNom = x => (x.de === x.a ? String(x.de) : `${x.de}–${x.a}`);
    /** un volume à moitié lu compte si la première lettre du nom est dans les lettres lues (« A à L », « A-L ») */
    function lettreLue(x, ctx) {
        const n = plat(ctx.personne?.last || '').replace(/[^a-z]/g, '')[0], m = plat(x.lettres || '').match(/\b([a-z])\s*(?:-|–|a|au)\s*([a-z])\b/);
        return !!(n && m && n >= m[1] && n <= m[2]);
    }
    const luRien = (x, ctx) => x.etat === 'rien' || (x.etat === 'moitie' && ctx.R.demi === 'lettre' && lettreLue(x, ctx));
    function fourchette(v, ctx) {
        const {de, a} = bornes(v), V = vols(v), marge = num(ctx.R.marge), tr = V.filter(x => x.etat === 'trouve'), tous = [];
        if (!(de >= 1000 && a >= de && a - de <= 150)) return {T: [], P: [], V, tr};
        for (let y = de; y <= a; y++) tous.push(y);
        const vu = y => V.some(x => y >= x.de && y <= x.a && luRien(x, ctx));
        const P = tous.filter(y => (tr.length ? tr.some(x => y >= x.de && y <= x.a) : !Array.from({length: marge + 1}, (_, i) => y + i).every(vu)));
        return {T: tous, P, V, tr};
    }
    const prochains = (v, ctx, f) => {
        const libres = f.V.filter(x => x.etat !== 'trouve' && !luRien(x, ctx)).map(x => ({x, n: f.P.filter(y => y >= x.de && y <= x.a).length})).filter(o => o.n);
        return libres.sort(ctx.R.ordre_vol === 'ancien' ? (p, q) => p.x.de - q.x.de : ctx.R.ordre_vol === 'recent' ? (p, q) => q.x.de - p.x.de : (p, q) => q.n - p.n || p.x.de - q.x.de);
    };
    const mots = R => ({rien: txt(R.mot_rien) || T('lu, rien'), trouve: txt(R.mot_trouve) || T('trouvé'), pas: txt(R.mot_pas) || T('pas lu'), moitie: T('lu à moitié')});
    function friseEnc(v, ctx) {
        const f = fourchette(v, ctx), R = ctx.R; if (!f.T.length) return null; const {de, a} = bornes(v), m = mots(R);
        const etat = y => (y < de ? 'avant' : y > a ? 'apres' : f.P.includes(y) ? (f.tr.length ? 'trouve' : 'possible') : 'rien');
        const COL = {possible: 'prob', trouve: R.coul_trouve || 'sur', rien: R.coul_rien || 'exclu', avant: '', apres: 'mort'};
        const nomEtat = {avant: T('avant'), possible: T('possible'), rien: m.rien, apres: T('après'), trouve: m.trouve};
        const titre = v.quoi === 'naissance' ? T('Quand cette personne est-elle née ?') : v.quoi === 'mariage' ? T('Quand a eu lieu le mariage ?') : K.selon(ctx.personne, T('Quand est-il mort ?'), T('Quand est-elle morte ?'), T('Quand est morte cette personne ?'));
        if (R.vue === 'decennies') {
            const d = [...new Set(f.T.map(y => Math.floor(y / 10) * 10))];
            return {forme: 'chemin', titre, sansFleche: true, l: d.map(x => { const p = f.P.filter(y => y >= x && y < x + 10); return {y: `${x}-${x + 9}`, t: p.length ? plural(p.length, 'année possible', 'années possibles') : m.rien, s: p.length ? COL[f.tr.length ? 'trouve' : 'possible'] : COL.rien}; })};
        }
        const tous = []; for (let y = de - 1; y <= a + 1; y++) tous.push(y);
        const par = Math.max(1, Math.floor(516 / ({fine: 14, moyenne: 24, large: 40}[R.largeur] || 24))), lignes = Math.ceil(tous.length / par), w = 516 / Math.min(par, tous.length);
        return {forme: 'libre', titre, w: 520, h: lignes * 46 + 26, svg: ({pc, cadre, texte}) => {
            let s = tous.map((y, i) => { const x = 2 + (i % par) * w, yy = Math.floor(i / par) * 46; return pc(`annee:${y}`, String(y), cadre(x, yy, w, 26, COL[etat(y)]) + (i % par === 0 || i === tous.length - 1 ? texte(x + w / 2, yy + 40, [String(y)], {t: 11, a: i % par ? 'end' : 'start'}) : '')); }).join('');
            let x = 2; [...new Set(tous.map(etat))].forEach(e => { s += pc(`legende:${e}`, nomEtat[e], cadre(x, lignes * 46 + 4, 14, 14, COL[e]) + texte(x + 20, lignes * 46 + 16, [nomEtat[e]], {t: 12, a: 'start'})); x += 40 + nomEtat[e].length * 7; });
            return s;
        }};
    }
    const volsAuto = (de, a, pas) => { const l = []; if (de && a >= de && a - de <= 150) for (let y = de; y <= a && l.length < 30; y += pas) l.push({de: y, a: Math.min(a, y + pas - 1), etat: 'pas'}); return l; };

    K.ajouter({
        cle: 'encadrer', n: 2, ico: '⏳', titre: 'Encadrer un décès inconnu', famille: 'fisc',
        aide: 'Chaque volume lu, même sans rien, resserre les années. L’app dit lequel ouvrir ensuite.',
        plus: 'une lecture sans résultat sert enfin à quelque chose', moins: 'sûr seulement si la personne est morte dans ce bureau',
        pour: ['personne'], annees: [1791, 1968], mots: 'fourchette volume table décès naissance mariage recherche négative',
        champs: v => [
            {k: 'quoi', t: 'choix', l: 'Je cherche', def: 'deces', plus: true, choix: [['deces', 'un décès'], ['naissance', 'une naissance'], ['mariage', 'un mariage']]},
            {k: 'de', t: 'annee', l: v.quoi === 'naissance' ? 'La plus ancienne année possible' : v.quoi === 'mariage' ? 'Encore célibataire en' : 'Dernière fois en vie'},
            {k: 'a', t: 'annee', l: v.quoi === 'naissance' ? 'La plus récente année possible' : v.quoi === 'mariage' ? 'Première mention du mariage' : 'Première mention « feu »'},
            {k: 'bureau', t: 'texte', l: 'Bureau, ou commune', max: 120, modele: true, ph: 'Ex. Villeneuve'},
            {k: 'vols', t: 'lignes', l: 'Les volumes de la table', ajout: '＋ Un volume', max: 40, large: true, modele: true, def: [], neuf: () => ({etat: 'pas'}), cols: [
                {k: 'de', t: 'annee', l: 'De'}, {k: 'a', t: 'annee', l: 'À'},
                {k: 'etat', t: 'choix', l: 'Lu ?', def: 'pas', choix: [['pas', 'pas lu'], ['rien', 'lu, rien'], ['trouve', 'trouvé'], ['moitie', 'à moitié']]},
                {k: 'lettres', t: 'texte', l: 'Lettres ou pages lues', ph: 'Ex. A à L', max: 40, si: l => l.etat === 'moitie'},
                {k: 'cote', t: 'texte', l: 'Cote', max: 60, plus: true}, {k: 'qui', t: 'texte', l: 'Qui le lit ?', max: 60, plus: true},
            ]},
            {k: 'autres', t: 'lignes', l: 'Autres ancêtres cherchés dans les mêmes volumes', ajout: '＋ Une personne', max: 20, plus: true, large: true, def: [], neuf: () => ({}), cols: [{k: 'nom', t: 'texte', l: 'Nom', max: 120}, {k: 'de', t: 'annee', l: 'De'}, {k: 'a', t: 'annee', l: 'À'}]},
        ],
        exemple: () => ({quoi: 'deces', de: 1814, a: 1829, bureau: 'Villeneuve', vols: [[1811, 1815, 'pas'], [1816, 1819, 'rien'], [1820, 1824, 'pas'], [1825, 1828, 'pas'], [1829, 1833, 'pas']].map(([de, a, etat]) => ({de, a, etat}))}),
        exempleCtx: () => ({personne: {id: 0, first: 'Antoine', last: 'DURAND', gender: 'male', naissance: {y: 1770}}, lieu: {id: 0, n: 'Villeneuve'}}),
        remplir: ctx => {
            const p = ctx.personne; if (!p) return {};
            const vus = [...arr(p.evts).filter(e => e.tag !== 'DEAT' && e.tag !== 'BURI' && e.y).map(e => e.y), ...arr(p.enfants).map(e => (e.naissance?.y ? e.naissance.y - (p.gender === 'female' ? 0 : 1) : 0))].filter(Boolean);
            const feu = /^\s*avant/i.test(p.deces?.date || '') ? p.deces.y : 0, de = vus.length ? Math.max(...vus) : p.naissance?.y || '';
            let a = feu || (p.naissance?.y ? p.naissance.y + 100 : ''); if (a && de && a < de) a = '';
            return {de, a, bureau: ctx.lieu?.n || '', vols: volsAuto(de, a && a - de > 40 ? de + 40 : a, 5)};
        },
        registre: (v, ctx) => {
            const V = vols(v), m = mots(ctx.R); if (!V.length) return null;
            return {titre: txt(v.bureau) ? T('Les volumes, bureau de {b}', {b: txt(v.bureau)}) : T('Les volumes'), cols: [[T('Volume'), 100], [T('Lu ?'), 160], [T('Cote'), 90], ...(ctx.R.partage ? [[T('Qui le lit'), 100]] : [])],
                lignes: V.map(x => [volNom(x), x.etat === 'moitie' ? `${m.moitie}${x.lettres ? ` (${x.lettres})` : ''}` : x.etat === 'trouve' ? `[[${m.trouve}]]` : x.etat === 'rien' ? m.rien : m.pas, x.cote || '', ...(ctx.R.partage ? [x.qui || ''] : [])]), hl: V.map((x, i) => (x.etat === 'trouve' ? i : -1)).filter(i => i >= 0)};
        },
        dessin: (v, ctx) => friseEnc(v, ctx),
        lire(v, ctx) {
            const R = ctx.R, nom = ctx.nom, l = [], {de, a} = bornes(v), q = v.quoi || 'deces', bur = txt(v.bureau) || ctx.lieu?.n || '';
            const seul = (deg, t, p, o) => ({conclusions: [C(deg, 'mort', t, p, o)], phrase: ''});
            if (!de || !a) return seul('voir', T('Il manque une année'), q === 'deces' ? T('Écris la dernière année où {nom} est en vie, et la première où un acte le dit « feu ».', {nom}) : T('Écris les deux années entre lesquelles chercher.'), {actions: [{a: 'lire', cle: 'feu', t: T('Lire les actes qui disent « feu »'), v: {}}]});
            if (a < de) return seul('att', T('Les deux années se contredisent'), q === 'deces' ? T('L’année « en vie » doit venir avant l’année « feu ». Relis les deux actes.') : T('La première année doit venir avant la seconde.'));
            if (a - de > 150) return seul('att', T('Trop d’années'), T('Plus de 150 ans entre les deux : relis les années.'));
            if (q === 'deces' && a < 1791) return seul('att', T('Avant 1791, pas de table de ce bureau'), T('Le fisc avait d’autres registres.'), {actions: [{a: 'lire', cle: 'avant1791', t: T('Lire avant 1791'), v: {an: a}}]});
            const f = fourchette(v, ctx), lu = f.V.filter(x => luRien(x, ctx)), P = f.P, possible = P.length ? K.entre(P) : '';
            if (q === 'deces' && ctx.personne?.deces?.date && !/^\s*(avant|après|vers|entre)/i.test(ctx.personne.deces.date)) l.push(C('att', 'fiche', T('Sa fiche a déjà une date de décès'), T('{d}. Vérifie avant de chercher.', {d: ctx.personne.deces.date})));
            if (q === 'deces' && ctx.personne?.naissance?.y && a - ctx.personne.naissance.y > 110) l.push(C('att', 'age', T('Plus de 110 ans en {a}', {a: String(a)}), T('La fiche dit une naissance vers {n} : relis les années.', {n: String(ctx.personne.naissance.y)})));
            const vu = lu.slice(0, 10).map(x => ({a: 'vu', ou: bur ? T('Bureau de l’enregistrement de {b}', {b: bur}) : T('Bureau de l’enregistrement'), cote: x.cote || '', y1: x.de, y2: x.a, p: T('Table lue pour {nom} : rien.', {nom})}));
            if (f.tr.length) {
                const x = f.tr[0];
                l.push(C('sur', 'trouve', T('Trouvé, volume {v}', {v: volNom(x)}), q === 'deces' ? T('Recopie sa ligne : « La mort vue par le fisc » s’ouvre avec le bureau et la cote.') : T('Recopie la ligne, puis l’acte lui-même.'), {preuve: T('volume {v}', {v: volNom(x)}), actions: [
                    ...(q === 'deces' ? [{a: 'moi', i: '🧾', t: T('Recopier sa ligne'), faire: async (v2, c2, api) => { const F = root.LCNDA_EXT?.fiscDeces, pid = c2.personne?.id; if (F?.placeDialog && pid) return void F.placeDialog({pid, name: c2.nom, folk: [{id: pid, n: c2.nom}], base: {st: '', bureau: txt(v2.bureau), cote: x.cote || c2.src?.cote || '', yrs: volNom(x)}}); api.aller({bloc: 'fisc'}); }}] : []),
                    ...vu]}));
                const V = {nom, b: bur || '?', v: volNom(x)};
                return {conclusions: l, phrase: q === 'deces' ? T('Le décès de {nom} est dans la table du bureau de {b}, volume {v}.', V) : T('{nom} est dans la table de {b}, volume {v}.', V)};
            }
            if (!P.length) { l.push(C('voir', 'mort', q === 'deces' ? T('Pas de décès dans ce bureau') : T('Rien dans ces volumes'), T('Toutes les années sont lues. Essaie le bureau d’à côté, celui d’un enfant marié, ou l’hôpital de la ville.'), {actions: [piste(T('{nom} : un autre bureau', {nom}), T('Le bureau voisin, celui d’un enfant marié, les hôpitaux de la ville, entre {a} et {b}.', {a: String(de), b: String(a)})), ...vu]})); return {conclusions: l, phrase: T('{nom} n’est dans aucun volume lu entre {a} et {b}.', {nom, a: String(de), b: String(a)})}; }
            const ec = f.T.length - P.length;
            const titre = q === 'naissance' ? T('Naissance {x}', {x: possible}) : q === 'mariage' ? T('Mariage {x}', {x: possible}) : K.selon(ctx.personne, T('Mort {x}', {x: possible}), T('Morte {x}', {x: possible}));
            l.push(C(lu.length ? 'prob' : 'sur', 'mort', titre, lu.length ? (q === 'deces' ? plural(ec, 'année écartée, si la mort a eu lieu dans ce bureau.', 'années écartées, si la mort a eu lieu dans ce bureau.') : plural(ec, 'année écartée.', 'années écartées.')) : plural(f.T.length, 'année possible pour l’instant.', 'années possibles pour l’instant.'), {preuve: q === 'deces' ? T('en vie en {a}, « feu » en {b}', {a: String(de), b: String(a)}) : T('entre {a} et {b}', {a: String(de), b: String(a)}), actions: [
                ...(q === 'deces' ? [{a: 'evt', qui: 'moi', tag: 'DEAT', date: K.dateEntre(Math.min(...P), Math.max(...P)), p: T('D’après les actes et les volumes lus.')}] : []), {a: 'regarde', acte: q === 'deces' ? 'death' : q === 'naissance' ? 'birth' : 'marriage', y1: Math.min(...P), y2: Math.max(...P), lieu: lieuDe(ctx)}, ...vu]}));
            const c = prochains(v, ctx, f);
            if (c.length) { const x = c[0].x; l.push(C('voir', 'prochain', T('Le prochain à ouvrir : {v}', {v: volNom(x)}), T('Il couvre {n} sur {t}.', {n: plural(c[0].n, 'année possible', 'années possibles'), t: P.length}) + (x.qui ? ' ' + T('C’est {q} qui le lit.', {q: x.qui}) : ''), {actions: [piste(T('{nom} : la table {v}', {nom, v: volNom(x)}), bur ? T('Bureau de {b}, série 3 Q des Archives départementales.', {b: bur}) : T('Série 3 Q des Archives départementales.'))]})); }
            else l.push(C('voir', 'prochain', f.V.length ? T('Tous les volumes utiles sont lus') : T('Ajoute les volumes'), f.V.length ? T('Les années qui restent ne sont dans aucun volume de la liste.') : T('Écris les années de chaque volume : l’app dira lequel ouvrir.')));
            const demi = f.V.filter(x => x.etat === 'moitie' && !luRien(x, ctx));
            if (demi.length) l.push(C('voir', 'demi', plural(demi.length, 'volume à finir', 'volumes à finir'), T('Lu à moitié : {x}. Ces années restent possibles.', {x: et(demi.map(volNom))})));
            const V = {x: possible, nom, a: String(de), b: String(a), l: et(lu.map(volNom))};
            const phrase = q === 'naissance' ? T('{nom} : naissance {x}.', V) : q === 'mariage' ? T('{nom} : mariage {x}.', V)
                : lu.length ? T('{nom} : décès {x}. En vie en {a}, déjà « feu » en {b}, rien dans la table du bureau pour {l}.', V) : T('{nom} : décès {x}. En vie en {a}, déjà « feu » en {b}.', V);
            return {conclusions: l, phrase};
        },
        sources: [FRIM('article 24 : six mois pour déclarer un décès, d’où la marge'), {t: 'Les tables du bureau sont en série Q (3 Q) des Archives départementales', sur: false}],
        deja: [FISC, {t: '🚫 Recherches sans résultat', p: 'les volumes lus sans rien y sont rangés', aller: {module: 'enquetes', onglet: 'enquetes'}}, {t: '🗃 Registres vus et à voir', p: 'le bloc d’enquête qui les liste', aller: {module: 'enquetes', onglet: 'enquetes'}}, {t: '🖨 Feuille de terrain', p: 'à remplir au crayon aux archives', aller: {module: 'enquetes', onglet: 'enquetes'}}],
        reglages: [
            {k: 'marge', t: 'nombre', l: 'Marge : le bureau notait parfois la mort plus tard', def: 0, min: 0, max: 5, unite: 'ans', regle: true},
            {k: 'demi', t: 'choix', l: 'Un volume lu à moitié', def: 'lettre', choix: [['lettre', 'compte s’il a lu la lettre du nom', '✓ écarte vite · ✗ les noms mal classés échappent'], ['jamais', 'ne compte pas avant d’être fini', '✓ prudent · ✗ la fourchette se resserre moins']]},
            {k: 'ordre_vol', t: 'choix', l: 'Quel volume conseiller d’abord', def: 'plus', choix: [['plus', 'celui qui couvre le plus d’années', '✓ le plus utile · ✗ saute dans le temps'], ['ancien', 'le plus ancien', '✓ dans l’ordre · ✗ parfois peu utile'], ['recent', 'le plus récent', '✓ proche du « feu » · ✗ parfois peu utile']]},
            {k: 'partage', t: 'case', l: 'Lire à plusieurs : montrer qui prend chaque volume', def: false},
            {k: 'vue', t: 'choix', l: 'La frise en', def: 'annees', choix: [['annees', 'années', '✓ précis · ✗ long pour un siècle'], ['decennies', 'décennies', '✓ court · ✗ moins précis']]},
            {k: 'largeur', t: 'choix', l: 'Largeur des cases', def: 'moyenne', choix: [['fine', 'fines', '✓ beaucoup d’années par ligne · ✗ petites'], ['moyenne', 'moyennes', '✓ lisible · ✗ plusieurs lignes au-delà de vingt ans'], ['large', 'larges', '✓ se touche au doigt · ✗ prend de la place']]},
            {k: 'coul_rien', t: 'choix', l: 'Une année lue sans rien', def: 'exclu', choix: [['exclu', 'rayée', '✓ se voit imprimée · ✗ chargé'], ['mort', 'noire', '✓ très net · ✗ comme « après »'], ['voir', 'en pointillé', '✓ léger · ✗ discret']]},
            {k: 'coul_trouve', t: 'choix', l: 'Une année trouvée', def: 'sur', choix: [['sur', 'bleue', '✓ ressort · ✗ sombre imprimée'], ['moi', 'cadre bleu épais', '✓ discret · ✗ se voit moins'], ['mort', 'noire', '✓ très net · ✗ comme « après »']]},
            {k: 'mot_pas', t: 'texte', l: 'Ton mot pour « pas lu »', def: '', ph: 'pas lu', max: 30},
            {k: 'mot_rien', t: 'texte', l: 'Ton mot pour « lu, rien »', def: '', ph: 'lu, rien', max: 30},
            {k: 'mot_trouve', t: 'texte', l: 'Ton mot pour « trouvé »', def: '', ph: 'trouvé', max: 30},
        ],
        enplus: [
            {k: 'naissance', i: '👶', t: 'La même chose pour une naissance ou un mariage', faire: async v => ({titre: T('Que cherches-tu ?'), lignes: [['naissance', T('Une naissance')], ['mariage', T('Un mariage')], ['deces', T('Un décès')]].filter(x => x[0] !== (v.quoi || 'deces')).map(([q, t]) => ({t, actions: [{a: 'moi', i: '⏳', t: T('Encadrer'), faire: async (v2, c2, api) => {
                const n = c2.personne?.naissance?.y || 0, x = q === 'naissance' ? {de: n ? n - 5 : '', a: n ? n + 5 : ''} : q === 'mariage' ? {de: n ? n + 18 : '', a: n ? n + 40 : ''} : {de: '', a: ''}; api.valeurs({quoi: q, ...x, vols: volsAuto(x.de, x.a, 10)}); }}]}))})},
            {k: 'autres', i: '👨‍👩‍👧', t: 'Les autres ancêtres à chercher dans ces volumes', si: v => vols(v).length > 0, faire: async (v, ctx, api) => {
                const f = vols(v), libres = f.filter(x => x.etat !== 'rien'), base = libres.length ? libres : f, y1 = Math.min(...base.map(x => x.de)), y2 = Math.max(...base.map(x => x.a));
                const r = await api.demander('encadrer_memes', {de: y1, a: y2, id: ctx.personne?.id || 0});
                const mains = arr(v.autres).filter(x => txt(x.nom)).map(x => ({nom: txt(x.nom), de: num(x.de), a: num(x.a), person_id: 0}));
                return {titre: T('Dans les mêmes volumes, {a} à {b}', {a: String(y1), b: String(y2)}), vide: T('Personne d’autre à chercher ces années-là.'), lignes: [...mains, ...arr(r?.lignes)].map(x => ({t: x.nom, person_id: x.person_id, p: et(f.filter(y => x.de && y.a >= x.de && y.de <= (x.a || x.de)).map(volNom)) || T('années à préciser'), actions: x.person_id ? [{a: 'moi', i: '⏳', t: T('Encadrer'), faire: () => api.ouvrir('encadrer', {de: x.de, a: x.a || '', bureau: v.bureau, vols: v.vols}, {personne: x.person_id})}] : []}))};
            }},
            {k: 'liste', i: '🖨', t: 'La liste des volumes à demander', si: v => vols(v).length > 0, faire: async (v, ctx, api) => {
                const l = prochains(v, ctx, fourchette(v, ctx));
                if (!l.length) return {titre: T('Volumes à demander'), vide: T('Plus aucun volume utile à demander.'), lignes: []};
                api.imprimer(T('Volumes à demander pour {nom}', {nom: ctx.nom}), `<p>${K.esc(txt(v.bureau) ? T('Bureau de {b}', {b: txt(v.bureau)}) : T('Bureau de l’enregistrement'))} · 3 Q</p><table border="1" cellpadding="6" style="border-collapse:collapse;width:100%"><tr><th>${K.esc(T('Volume'))}</th><th>${K.esc(T('Cote'))}</th><th>${K.esc(T('Qui le lit'))}</th><th>${K.esc(T('Trouvé ?'))}</th></tr>${l.map(o => `<tr><td>${volNom(o.x)}</td><td>${K.esc(o.x.cote || '')}</td><td>${K.esc(o.x.qui || '')}</td><td style="width:40%"></td></tr>`).join('')}</table>`);
                return {titre: T('Volumes à demander'), lignes: l.map(o => ({t: volNom(o.x), p: plural(o.n, 'année possible', 'années possibles')}))};
            }},
        ],
        revue: {t: 'Les morts sans date que tes actes encadrent', aide: 'La dernière année où la personne est en vie, la première où elle est dite morte.'},
        outils: {fourchette},
    });

    /* ═════════ 4. les autres tables du même bureau ═════════ */
    const TB = {
        contrat: {n: 'Contrats de mariage', c: ['Futur époux', 'Future épouse'], col: ['Futurs époux', 'Notaire', 'Date']}, testament: {n: 'Testaments', c: ['Qui l’a écrit', ''], col: ['Qui l’a écrit', 'Notaire', 'Enregistré le']},
        donation: {n: 'Donations', c: ['Qui donne', 'À qui'], col: ['Qui donne', 'À qui', 'Date']}, vente: {n: 'Vendeurs et acheteurs', c: ['Vendeur', 'Acheteur'], col: ['Vendeur', 'Acheteur', 'Date']},
        partage: {n: 'Partages', c: ['Ceux qui partagent', 'Biens de'], col: ['Ceux qui partagent', 'Biens de', 'Date']}, bail: {n: 'Baux (fermes louées)', c: ['Propriétaire', 'Fermier'], col: ['Propriétaire', 'Fermier', 'Date, durée']},
    };
    const mesTables = R => arr(R?.mes_tables).filter(x => txt(x.nom)).slice(0, 8);
    function tableDe(v, R) {
        const q = String(v.table || 'contrat'); if (TB[q]) return {q, ...TB[q]};
        const x = mesTables(R)[Number(q.slice(1))]; if (!x) return {q: 'contrat', ...TB.contrat};
        const c = [txt(x.col1) || 'Qui', txt(x.col2)]; return {q, x, n: txt(x.nom), c, col: [c[0], c[1], 'Date']};
    }
    const lig = v => arr(v.l).map((x, i) => ({...x, id: x.id || i + 1, n1: txt(x.n1), n2: txt(x.n2), d: date(x.date)}));
    const nomsDe = s => s.split(/\s*(?:,|;| et )\s*/).filter(Boolean);
    /** « nom ; nom ; notaire ; date », une ligne par fait */
    const coller = s => String(s || '').split('\n').map(x => x.split(/\s*[;\t]\s*/)).filter(p => p.join('').trim()).slice(0, 30).map(p => {
        const d = p.findIndex(x => /\d{4}|an [ivx]+/i.test(x)), r = p.filter((_, i) => i !== d), no = r.findIndex(x => /^(m[eᵉ]\.?|ma[iî]tre)\s/i.test(x)), notaire = no >= 0 ? r.splice(no, 1)[0] : ''; return {date: d >= 0 ? p[d] : '', n1: r[0] || '', n2: r[1] || '', notaire}; });

    function lireTable(v, ctx) {
        const R = ctx.R, l = [], t = tableDe(v, R), L = lig(v), autour = num(R.autour), phrases = [], lieu = lieuDe(ctx);
        if (TB[t.q] && arr(R.tables).length && !R.tables.includes(t.q)) l.push(C('att', 'masquee', T('Cette table est masquée dans tes réglages'), T('Elle est lue quand même.')));
        if (!L.some(x => txt(x.date) || x.n1)) return {conclusions: [...l, C('voir', 'vide', T('Recopie une ligne'), T('Les noms et la date : c’est la date qui fait parler la table.'))], phrase: ''};
        L.slice(0, 7).forEach(x => {
            const d = x.d, k = s => `${s}-${x.id}`, who = x.n1 || T('cette personne'), not = txt(x.notaire), nm = [x.n1, x.n2].filter(Boolean).map(majNom);
            if (!d) { l.push(C('att', k('date'), T('Date illisible'), K.pasDate(x.date) || T('Écris-la comme « 14 janvier 1812 ». Une date de la Révolution se lit aussi.'))); return; }
            if (d.y < 1791) { l.push(C('att', k('avant'), T('Avant 1791, les registres ont d’autres noms'), T('Contrôle des actes, insinuation, centième denier.'), {actions: [{a: 'lire', cle: 'avant1791', t: T('Lire avant 1791'), v: {an: d.y}}]})); return; }
            const preuve = T('{x}, le {d}', {x: nm.join(' · ') || T(t.n), d: dit(d)});
            const notaire = [not ? piste(T('L’acte chez {n}', {n: not}), T('Le {d} : minutes du notaire, série E.', {d: dit(d)})) : piste(T('L’acte du {d}', {d: dit(d)}), T('Cherche le notaire, puis ses minutes en série E.'))];
            if (t.q === 'contrat') {
                const fin = plus(d, {mois: (num(R.d_contrat) || 3) + autour}), e = x.n2 ? T('dans la commune de {n}', {n: prenom(x.n2)}) : T('dans la commune de la future');
                l.push(C('prob', k('mariage'), T('Mariés peu après'), T('Souvent dans les jours ou les semaines qui suivent : cherche entre {a} et {b}, d’abord {e}.', {a: M(plus(d, {mois: -autour})), b: M(fin), e}), {preuve, actions: [{a: 'regarde', acte: 'marriage', y1: d.y, y2: fin.y, lieu, q: nm.join(' ')}]}));
                l.push(C('voir', k('contrat'), T('Le contrat existe sans doute encore'), not ? T('{n}, le {d}, série E. Il nomme les parents et dit souvent qui est mort.', {n: not, d: dit(d)}) : T('Chez le notaire, le {d}, série E. Il nomme les parents et dit souvent qui est mort.', {d: dit(d)}), {preuve, actions: [{a: 'evt', ...qui(x.n1, ctx), tag: 'MARC', date: txt(x.date), p: nm.join(' · ')}, ...notaire]}));
                l.push(C('voir', k('dot'), T('La dot'), T('Elle va dans « Héritages des ancêtres », avec ce qu’elle vaudrait aujourd’hui.'), {preuve, actions: [{a: 'aller', liste: 'successions', t: T('Ouvrir')}]}));
                phrases.push(x.n2 ? T('{a} et {b} passent leur contrat de mariage le {d}.', {a: majNom(x.n1), b: majNom(x.n2), d: dit(d)}) : T('{a} passe son contrat de mariage le {d}.', {a: majNom(who), d: dit(d)}));
            } else if (t.q === 'testament') {
                const mo = num(R.d_testament) || 3, avant = plus(d, {mois: -mo - autour}), q = qui(x.n1, ctx), deces = q.qui === 'moi' ? ctx.personne?.deces : null;
                l.push(C('prob', k('mort'), T('La mort est toute proche'), T('Un testament s’enregistrait dans les {m} mois après la mort : cherche le décès entre {a} et {b}.', {m: mo, a: M(avant), b: M(plus(d, {mois: autour}))}), {preuve, actions: [{a: 'evt', ...q, tag: 'DEAT', date: K.dateEntre(avant.y, d.y)}, {a: 'regarde', acte: 'death', y1: avant.y, y2: d.y, lieu}]}));
                if (deces?.y > d.y) l.push(C('att', k('fiche'), T('Sa fiche donne un décès en {y}', {y: String(deces.y)}), T('Le testament est enregistré avant : une date est fausse, ou c’est un homonyme.'), {preuve}));
                l.push(C('voir', k('testament'), T('Le testament lui-même'), (not ? T('Chez {n}.', {n: not}) : T('Chez le notaire.')) + ' ' + T('Il nomme souvent des neveux, des filleuls, des voisins : des gens qu’aucun autre acte ne relie.'), {preuve, actions: notaire}));
                phrases.push(T('Le testament de {a} est enregistré le {d} : la mort est toute proche.', {a: majNom(who), d: dit(d)}));
            } else if (t.q === 'donation') {
                const enf = arr(ctx.personne?.enfants).filter(e => e.naissance?.y && e.naissance.y <= d.y), q = qui(x.n1, ctx), n = num(x.nb), moi = q.qui === 'moi' && !!ctx.personne?.id;
                l.push(C('prob', k('neant'), T('Voilà peut-être pourquoi « néant »'), T('Des biens étaient donnés dès le {d}. À la mort, le bureau avait moins à réclamer, parfois rien.', {d: dit(d)}), {preuve, actions: [{a: 'aller', bloc: 'fisc', t: T('La ligne du fisc')}, ...notaire]}));
                if (n) l.push(C('sur', k('enfants'), plural(n, 'enfant nommé ce jour-là', 'enfants nommés ce jour-là'), moi && enf.length < n ? T('Ton arbre en montre {a} : il en manque.', {a: enf.length}) : T('Compare avec ton arbre.'), {preuve, actions: moi && enf.length < n ? [piste(T('Les enfants de {nom}', {nom: ctx.nom}), T('La donation du {d} en montre {n}.', {d: dit(d), n}))] : []}));
                l.push(C('voir', k('fin'), T('La fin de sa vie'), T('L’acte dit souvent chez qui la personne sera logée et nourrie.'), {preuve}));
                phrases.push(x.n2 ? T('{a} fait une donation à {b} le {d}.', {a: majNom(who), b: x.n2, d: dit(d)}) : T('{a} fait une donation le {d}.', {a: majNom(who), d: dit(d)}));
            } else if (t.q === 'vente') {
                const ach = x.n2 ? majNom(x.n2) : T('l’acheteur'), vq = qui(x.n1, ctx), meme = vq.qui === 'moi' ? arr(ctx.personne?.evts).filter(e => e.y === d.y && e.t) : [];
                l.push(C('prob', k('terre'), T('Une terre change de mains'), T('Au cadastre, elle passe souvent chez {a} un an ou deux plus tard : regarde vers {b} ou {c}.', {a: ach, b: String(d.y + 1), c: String(d.y + 2)}), {preuve, actions: [{a: 'lire', cle: 'comptes', t: T('Suivre la terre au cadastre'), v: {}}]}));
                l.push(C('voir', k('acte'), T('L’acte complet'), T('Chez le notaire, le {d}. Il dit souvent d’où venait la terre : d’un parent, ou du conjoint.', {d: dit(d)}), {preuve, actions: notaire}));
                l.push(C('voir', k('pourquoi'), T('Pourquoi vendre ?'), meme.length ? T('La même année, sur sa fiche : {e}.', {e: et(meme.slice(0, 3).map(e => e.t))}) : T('Une dette, une dot, un départ ? Regarde ce qui se passe dans la famille cette année-là.'), {preuve}));
                phrases.push(T('{a} vend une terre à {b} le {d}.', {a: majNom(who), b: ach, d: dit(d)}));
            } else if (t.q === 'partage') {
                const noms = nomsDe(x.n1), feu = x.n2.replace(/^feue?\s+/i, ''), q = feu ? qui(feu, ctx) : {qui: 0};
                l.push(C('sur', k('mort'), feu ? T('{n} : décès avant ce jour', {n: majNom(feu)}) : T('Un parent est déjà mort'), T('Avant le {d}. Si l’autre parent n’est pas nommé : vit-il encore ?', {d: dit(d)}), {preuve, actions: feu ? [{a: 'evt', ...q, tag: 'DEAT', date: K.dateAvant(d.y)}] : []}));
                const moi = q.qui === 'moi' && !!ctx.personne?.id, fra = [...arr(ctx.personne?.enfants)], manque = moi ? noms.filter(n => { const o = K.nom(n), pr = K.cle(o.first || o.last).split(' ')[0]; return !fra.some(p => K.cle(p.first).split(' ')[0] === pr); }) : [];
                if (noms.length) l.push(C('voir', k('fratrie'), T('Toute une fratrie sur une ligne'), manque.length ? T('À ajouter à ton arbre ? {m}.', {m: et(manque)}) : plural(noms.length, 'nom ici : compare avec ton arbre.', 'noms ici : compare avec ton arbre.'), {preuve, actions: manque.slice(0, 6).map(n => ({a: 'personne', de: 'moi', lien: 'child', first: prn(n), last: ctx.personne.last, t: T('Ajouter {x}', {x: n})}))}));
                l.push(C('voir', k('lots'), T('Qui reçoit quoi'), T('L’acte donne chaque lot. Il va dans « Héritages des ancêtres ».'), {preuve, actions: [{a: 'aller', liste: 'successions', t: T('Ouvrir')}, ...notaire]}));
                const V = {d: dit(d), a: noms.length ? x.n1 : T('les héritiers'), b: majNom(feu)};
                phrases.push(feu ? T('Le {d}, partage des biens de feu {b} entre : {a}.', V) : T('Le {d}, partage entre : {a}.', V));
            } else if (t.q === 'bail') {
                const n = num(x.duree), a = d.y, b = a + (n || 9), rec = K.RECENSEMENTS.filter(y => y >= a && y <= b), ferm = x.n2 ? majNom(x.n2) : T('le fermier'), pro = x.n1 ? majNom(x.n1) : T('le propriétaire');
                l.push(C('prob', k('ou'), T('Où vivait le fermier'), n ? T('À la ferme de {p}, de {a} à {b} si le bail est allé au bout.', {p: pro, a: String(a), b: String(b)}) : T('À la ferme de {p}, à partir de {a}. La durée n’est pas écrite.', {p: pro, a: String(a)}), {preuve, actions: [{a: 'evt', ...qui(x.n2, ctx), tag: 'RESI', date: txt(x.date), p: T('ferme de {p}', {p: pro})}]}));
                if (rec.length) l.push(C('voir', k('recensement'), T('Recensement : {x}', {x: et(rec.map(String))}), T('Va droit à cette ferme : toute la maison y est, avec les domestiques.'), {preuve, actions: [{a: 'regarde', acte: 'census', y1: rec[0], y2: rec[rec.length - 1], lieu}]}));
                else l.push(C('voir', k('recensement'), T('Pas de recensement ces années-là'), T('Les listes par maison commencent le plus souvent en 1836. Essaie les listes d’impôts.'), {preuve, actions: [{a: 'lire', cle: 'listes', t: T('Lire les listes de chaque année'), v: {}}]}));
                l.push(C('voir', k('apres'), T('Le bail d’après'), T('Vers {y} : renouvelé, ou un départ.', {y: String(b)}), {preuve, actions: [piste(T('Le bail suivant de {f}', {f: ferm}), T('Vers {y}, chez les notaires et à la table des baux.', {y: String(b)}))]}));
                phrases.push(n ? T('{f} prend une ferme de {p} le {d}, pour {n}.', {f: ferm, p: pro, d: dit(d), n: plural(n, 'an', 'ans')}) : T('{f} prend une ferme de {p} le {d}.', {f: ferm, p: pro, d: dit(d)}));
            } else {
                const mo = num(t.x.mois) || 3, av = t.x.sens === 'avant';
                l.push(C('prob', k('mien'), txt(t.x.concl) || t.n, T('Cherche entre {a} et {b}.', {a: M(plus(d, {mois: av ? -mo - autour : -autour})), b: M(plus(d, {mois: av ? autour : mo + autour}))}), {preuve, actions: notaire}));
                phrases.push(T('{t} : {x}, le {d}.', {t: t.n, x: nm.join(' · '), d: dit(d)}));
            }
        });
        if (L.length > 7) l.push(C('voir', 'suite', T('Sept lignes lues ici'), T('Lis les suivantes dans une autre lecture.')));
        if (R.avert_1865 && L.some(x => x.d && x.d.y > 1865)) l.push(C('voir', 'apres1865', T('Après 1865'), T('Ces tables sont souvent remplacées par un seul répertoire. Demande-le en salle de lecture.')));
        return {conclusions: l, phrase: phrases.join(' ')};
    }

    K.ajouter({
        cle: 'tables', n: 4, ico: '🗂', titre: 'Les autres tables du même bureau', famille: 'fisc',
        aide: 'Le même bureau listait aussi les contrats de mariage, les testaments, les ventes. La date fait la conclusion.',
        plus: 'la date et le notaire trouvés sans lire tous les notaires', moins: 'certaines tables ont disparu selon les bureaux',
        pour: ['personne'], annees: [1791, 1865], mots: 'table contrats de mariage testaments donations vendeurs acquéreurs partages baux notaire',
        champs: (v, ctx) => { const t = tableDe(v, ctx.R); return [
            {k: 'table', t: 'choix', l: 'Quelle table ?', def: 'contrat', choix: [...Object.entries(TB).filter(([k]) => k === v.table || !arr(ctx.R?.tables).length || ctx.R.tables.includes(k)).map(([k, x]) => [k, x.n]), ...mesTables(ctx.R).map((x, i) => [`t${i}`, txt(x.nom)])]},
            {k: 'l', t: 'lignes', l: 'Les lignes recopiées', ajout: '＋ Une ligne', max: 30, large: true, def: [], neuf: () => ({}), cols: [
                {k: 'date', t: 'date', l: t.q === 'testament' ? 'Enregistré le' : 'La date écrite sur la ligne', ph: 'Ex. 14 janvier 1812'}, {k: 'n1', t: 'texte', l: t.c[0] || 'Qui', ph: t.q === 'partage' ? 'Ex. Jean, Marie et Anne Mazaud' : 'Ex. Mazaud Pierre', max: 200},
                ...(t.c[1] ? [{k: 'n2', t: 'texte', l: t.c[1], max: 200}] : []), {k: 'notaire', t: 'texte', l: 'Notaire', ph: 'Ex. Mᵉ Valombre', max: 120},
                ...(t.q === 'bail' ? [{k: 'duree', t: 'nombre', l: 'Durée', min: 1, max: 99, unite: 'ans'}] : []), ...(t.q === 'donation' ? [{k: 'nb', t: 'nombre', l: 'Enfants nommés', min: 0, max: 30}] : [])]},
            {k: 'colle', t: 'long', l: 'Ou colle plusieurs lignes', plus: true, large: true, ph: 'Mazaud Pierre ; Lacombe Jeanne ; Mᵉ Valombre ; 14 janvier 1812', aide: 'Une ligne du registre par ligne, des points-virgules entre les noms, le notaire et la date.'},
        ]; },
        exemple: () => ({table: 'contrat', l: [{date: '14 janvier 1812', n1: 'Mazaud Pierre', n2: 'Lacombe Jeanne', notaire: 'Mᵉ Valombre'}]}),
        remplir: ctx => { const p = ctx.personne, c = arr(p?.conjoints)[0]; return {l: c ? [{date: '', n1: p.gender === 'female' ? c.n : p.n, n2: p.gender === 'female' ? p.n : c.n, notaire: ''}] : []}; },
        registre: (v, ctx) => {
            const t = tableDe(v, ctx.R), L = lig(v); if (!L.length) return null;
            const deux = t.q === 'contrat' || t.q === 'testament';
            return {titre: T('Table : {t}', {t: T(t.n)}), cols: [[T(t.col[0]), deux ? 210 : 190], [t.col[1] ? T(t.col[1]) : '', 145], [T(t.col[2]), 170]],
                lignes: L.map(x => { const d = x.d ? `[[${dit(x.d)}]]` : x.date || ''; return t.q === 'contrat' ? [[x.n1, x.n2].filter(Boolean).join(' · '), x.notaire || '', d] : t.q === 'testament' ? [x.n1, x.notaire || '', d] : [x.n1, x.n2, t.q === 'bail' && num(x.duree) ? `${d}, ${plural(num(x.duree), 'an', 'ans')}` : d]; }), hl: []};
        },
        lire: lireTable,
        sources: [FRIM('article 21 : les testaments enregistrés dans les trois mois de la mort'), {t: 'Les tables du bureau sont en série Q (3 Q), les minutes des notaires en série E', sur: false}],
        deja: [{t: '📒 Répertoire des notaires', p: 'les actes rangés par notaire', aller: {outil: 'notaires'}}, {t: '🏠 Héritages et successions', p: 'garde les biens, la dot et qui les reçoit', aller: {liste: 'successions'}}, {t: '🔗 Actes jumeaux', p: 'relie le contrat au mariage', aller: {outil: 'jumeaux'}}, FISC],
        reglages: [
            {k: 'tables', t: 'cases', l: 'Les tables à montrer', def: Object.keys(TB), choix: Object.entries(TB).map(([k, x]) => [k, x.n, '✓ visible dans la liste · ✗ une de plus à parcourir'])},
            {k: 'autour', t: 'nombre', l: 'Fourchette en plus autour de chaque date', def: 0, min: 0, max: 24, unite: 'mois'},
            {k: 'd_contrat', t: 'nombre', l: 'Entre le contrat et le mariage', def: 3, min: 1, max: 36, unite: 'mois', regle: true},
            {k: 'd_testament', t: 'nombre', l: 'Entre la mort et le testament enregistré', def: 3, min: 1, max: 36, unite: 'mois', regle: true},
            {k: 'avert_1865', t: 'case', l: 'Avertir pour les dates après 1865', def: true, aide: '✓ évite de chercher une table qui n’existe plus · ✗ faux dans certains bureaux'},
            {k: 'mes_tables', t: 'lignes', l: 'Tes tables à toi', av: true, max: 8, ajout: '＋ Une table', def: [], cols: [{k: 'nom', t: 'texte', l: 'Nom de la table'}, {k: 'col1', t: 'texte', l: 'Colonne 1'}, {k: 'col2', t: 'texte', l: 'Colonne 2'}, {k: 'sens', t: 'choix', l: 'Chercher', def: 'apres', choix: [['apres', 'après la date'], ['avant', 'avant la date']]}, {k: 'mois', t: 'nombre', l: 'Dans les', min: 1, max: 600, unite: 'mois'}, {k: 'concl', t: 'texte', l: 'Ce qu’elle prouve'}]},
        ],
        enplus: [
            {k: 'coller', i: '📋', t: 'Plusieurs lignes recopiées d’un coup', faire: async (v, ctx, api) => {
                const n = coller(v.colle); if (!n.length) return {titre: T('Plusieurs lignes'), texte: T('Colle tes lignes dans « Ou colle plusieurs lignes », dans « Plus de détails », puis reviens ici.')};
                api.valeurs({l: [...arr(v.l).filter(x => txt(x.date) || txt(x.n1)), ...n], colle: ''});
                return {titre: T('Plusieurs lignes'), texte: plural(n.length, 'ligne ajoutée.', 'lignes ajoutées.')};
            }},
            {k: 'notaire', i: '📒', t: 'Ranger le notaire au « Répertoire des notaires »', si: v => arr(v.l).some(x => txt(x.notaire)), faire: async (v, ctx, api) => {
                const t = tableDe(v, ctx.R), par = {}; for (const x of lig(v)) if (txt(x.notaire)) (par[txt(x.notaire)] = par[txt(x.notaire)] || []).push(x);
                const bodies = Object.entries(par).map(([n, l]) => ({title: T('Lu à la table du bureau : {n}', {n}), kind: 'repertoire', place: ctx.lieu?.n || '', data: {gabarit: {kind: 'repertoire', fields: {notaire: {v: n}, lieu: {v: ctx.lieu?.n || ''}}, lines: l.map(x => ({date: txt(x.date), nature: T(t.n), parties: [x.n1, x.n2].filter(Boolean).join(' · ')}))}}}));
                let ids = []; const poser = async () => { ids = []; for (const b of bodies) { const r = await api.post('save_act_transcription', b); ids.push(r?.result?.id || r?.id); } };
                await poser(); api.undoToast(T('Rangé au répertoire des notaires'), {undo: async () => { for (const id of ids) await api.post('delete_act_transcription', {id}); }, redo: poser});
                return {titre: T('Répertoire des notaires'), lignes: Object.entries(par).map(([n, l]) => ({t: n, p: plural(l.length, 'acte', 'actes')}))};
            }},
        ],
        revue: {t: 'Les mariages dont le contrat est à chercher', aide: 'Les mariages de 1791 à 1865 sans contrat noté : la table des contrats de mariage le donne.'},
        outils: {coller},
    });

    /* ═════════ 6. toute la fratrie, ou tout le village ═════════ */
    const GROUPE = {fratrie: ['La fratrie', 'les frères et sœurs'], cousins: ['Les cousins', 'les cousins'], village: ['Tous les morts d’une année, au village', 'les morts relevés'], metier: ['Le même métier', 'les gens du même métier']};
    const rel = (v, ctx) => arr(v.l).map((x, i) => ({...x, id: x.id || i + 1, nom: txt(x.nom), etat: x.etat || 'somme', s: x.etat && x.etat !== 'somme' ? 0 : num(x.somme), an: num(x.annee), age: x.age === '' || x.age == null ? null : num(x.age)}))
        .filter(x => x.nom && !ctx.gens?.[x.qui?.id]?.cachee);
    function classes(v, ctx) {
        const R = ctx.R, tous = rel(v, ctx), l = R.petits ? tous : tous.filter(x => !(x.petit || (x.age != null && x.age < num(R.age_petit))));
        const tri = [...l].sort(R.tri === 'age' ? (a, b) => (b.age ?? -1) - (a.age ?? -1) : R.tri === 'annee' ? (a, b) => (a.an || 9999) - (b.an || 9999) : (a, b) => b.s - a.s || (a.etat === 'absent') - (b.etat === 'absent'));
        const mots = s => K.cle(s).split(' ').sort().join(' '), moiNom = mots(txt(R.valeur) || ctx.nom), estMoi = x => mots(x.nom) === moiNom || (!txt(R.valeur) && !!x.qui?.id && x.qui.id === ctx.personne?.id);
        return {l, tri, ecartes: tous.length - l.length, moi: l.find(estMoi) || null, k: [...l].filter(x => x.etat === 'somme' && x.s > 0).sort((a, b) => b.s - a.s)};
    }
    function montant(x, ctx) {
        const R = ctx.R, y = x.an || 0;
        if (x.etat === 'neant') return T('néant');
        if (x.etat === 'absent') return T('pas trouvé');
        if (R.unite === 'journees') { const j = journee(y, R); if (j) return plural(Math.round(x.s / j), 'journée', 'journées'); }
        if (R.monnaie === 'auj') { const e = argent(x.s, y); if (e) return e; }
        return T('{n} F', {n: nf(x.s)});
    }
    function modele(v, ctx) {
        const R = ctx.R, {tri, k, moi} = classes(v, ctx); if (!tri.length) return null;
        const titre = v.qui === 'village' ? T('Ce que chacun laissait, au village') : T('Ce que chacun laissait');
        const rang = x => (x.etat === 'somme' && x.s ? 1 + k.filter(o => o.s > x.s).length : 0);
        const ecrit = x => (R.unite === 'rang' && rang(x) ? T('rang {n}', {n: rang(x)}) : montant(x, ctx));
        const etat = x => (R.coul === 'simple' ? '' : moi && x.id === moi.id && R.coul !== 'toutes' ? 'moi' : x.etat === 'somme' ? 'sur' : x.etat === 'neant' ? 'exclu' : 'voir');
        if (R.forme === 'points') return {forme: 'courbe', titre, l: tri.map((x, i) => ({y: x.an || i + 1, v: x.s, vt: `${prenom(x.nom)} : ${ecrit(x)}`, s: etat(x)}))};
        if (R.forme === 'maisons') {
            const max = Math.max(1, ...k.map(x => x.s)), vus = tri.slice(0, 40), h = Math.ceil(vus.length / 4) * 110;
            return {forme: 'libre', titre, w: 520, h, svg: ({pc, texte, C: c}) => vus.map((x, i) => { const cx = 65 + (i % 4) * 130, base = Math.floor(i / 4) * 110 + 66, t = x.etat === 'somme' ? 18 + 42 * Math.sqrt(x.s / max) : 18, e = etat(x);
                return pc(`maison:${x.id}`, x.nom, `<path d="M${cx - t / 2} ${base}v${-t * .6}l${t / 2} ${-t * .45}l${t / 2} ${t * .45}v${t * .6}z" fill="${e === 'sur' || e === 'moi' ? c.bleu : c.fond}" stroke="${c.encre}" stroke-width="${e === 'moi' ? 4 : 2}"${x.etat === 'somme' ? '' : ' stroke-dasharray="4 3"'}/>` + texte(cx, base + 18, [K.court(majNom(x.nom), 18)], {t: 12, gras: e === 'moi'}) + texte(cx, base + 34, [ecrit(x)], {t: 12})); }).join('')};
        }
        return {forme: 'barres', titre, l: tri.map(x => ({t: majNom(x.nom), v: x.s, vt: ecrit(x), s: etat(x)}))};
    }
    function carte(pts) {
        const la = pts.map(p => p.lat), lo = pts.map(p => p.lon), a = [Math.min(...la), Math.max(...la)], b = [Math.min(...lo), Math.max(...lo)], max = Math.max(1, ...pts.map(p => p.s));
        return {forme: 'libre', titre: T('Les sommes, commune par commune'), w: 520, h: 360, svg: ({pc, texte, cadre, C: c}) => cadre(1, 1, 518, 358, '') + pts.map(p => {
            const x = b[1] > b[0] ? 70 + (p.lon - b[0]) / (b[1] - b[0]) * 380 : 260, y = a[1] > a[0] ? 310 - (p.lat - a[0]) / (a[1] - a[0]) * 240 : 180, r = 6 + 24 * Math.sqrt(p.s / max);
            return pc(`commune:${p.n}`, p.n, `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${p.s ? c.clair : c.fond}" stroke="${c.encre}" stroke-width="2"/>` + texte(x, y - r - 18, [p.n], {gras: true, t: 12}) + texte(x, y - r - 4, [T('{n} F', {n: nf(p.s)})], {t: 12}));
        }).join('')};
    }
    async function ranger(v, ctx, api) {
        const {l} = classes(v, ctx), y = [...new Set(l.map(x => x.an).filter(Boolean))].sort();
        const body = {record_type: 'succession', status: 'done', city_name: ctx.lieu?.n || '', place_id: ctx.lieu?.id || 0, archive_reference: ctx.src?.cote || '', year_text: y.length ? `${y[0]}${y.length > 1 ? `-${y[y.length - 1]}` : ''}` : '',
            found: l.map(x => `${x.nom}${x.an ? ` (${x.an})` : ''} : ${x.etat === 'somme' ? T('{n} F', {n: nf(x.s)}) : x.etat === 'neant' ? T('néant') : T('pas trouvé')}`).join(' ; '), searched: T('Table des successions')};
        let id = 0; const poser = async () => { const r = await api.post('save_archive_digest', body); id = r?.result?.id || r?.id; };
        await poser(); api.undoToast(T('Relevé rangé dans « Dépouillements »'), {undo: async () => { await api.post('delete_archive_digest', {id}); }, redo: poser});
        return {titre: T('Dépouillements'), texte: plural(l.length, 'ligne rangée.', 'lignes rangées.')};
    }

    K.ajouter({
        cle: 'comparer', n: 6, ico: '👪', titre: 'Toute la fratrie, ou tout le village', famille: 'fisc',
        aide: 'Dans la même table, relève d’un coup les frères et sœurs, ou tous les morts d’une année.',
        plus: 'on voit qui a gardé la terre et qui est parti', moins: 'plus long à recopier qu’une seule ligne',
        pour: ['personne', 'lieu'], annees: [1791, 1968], mots: 'comparer fratrie village succession somme néant richesse rang',
        champs: [
            {k: 'qui', t: 'choix', l: 'Qui relever ?', def: 'fratrie', choix: Object.entries(GROUPE).map(([k, x]) => [k, x[0]])},
            {k: 'l', t: 'lignes', l: 'Les lignes relevées', ajout: '＋ Une ligne', max: 200, large: true, def: [], neuf: () => ({etat: 'somme'}), cols: [
                {k: 'nom', t: 'texte', l: 'Nom', ph: 'Ex. Mazaud Jean', max: 120}, {k: 'annee', t: 'annee', l: 'Mort en'},
                {k: 'etat', t: 'choix', l: 'Ce que dit la table', def: 'somme', choix: [['somme', 'une somme'], ['neant', 'néant'], ['absent', 'pas trouvé']]},
                {k: 'somme', t: 'nombre', l: 'Somme, en francs', min: 0, max: 1e8, si: x => (x.etat || 'somme') === 'somme'},
                {k: 'age', t: 'nombre', l: 'Âge', min: 0, max: 120, plus: true}, {k: 'petit', t: 'case', l: 'Décès en bas âge', plus: true}, {k: 'commune', t: 'texte', l: 'Commune', max: 120, plus: true}, {k: 'qui', t: 'personne', l: 'Sa fiche', plus: true},
            ]},
        ],
        exemple: () => ({qui: 'fratrie', l: [['Mazaud Jean', 1851, 'somme', 2100], ['Mazaud Marie', 1843, 'neant', ''], ['Mazaud Pierre', 1849, 'somme', 640], ['Mazaud Anne', '', 'absent', '']].map(([nom, annee, etat, somme]) => ({nom, annee, etat, somme}))}),
        remplir: ctx => {
            const p = ctx.personne; if (!p) return {};
            return {qui: 'fratrie', l: [p, ...arr(p.fratrie)].filter(x => !x.cachee).map(x => ({nom: x.n, annee: x.deces?.y || '', etat: 'somme', somme: '', age: x.deces?.y && x.naissance?.y ? x.deces.y - x.naissance.y : '', commune: x.deces?.lieu || '', qui: {id: x.id, n: x.n}}))};
        },
        registre: (v, ctx) => {
            const {l} = classes(v, ctx); if (!l.length) return null;
            return {titre: T('Table des successions'), cols: [[T('Nom'), 200], [T('Mort en'), 80], [T('Déclaré'), 150]], lignes: l.map(x => [x.nom, x.an || '—', x.etat === 'somme' ? (x.s ? `[[${T('{n} F', {n: nf(x.s)})}]]` : '…') : x.etat === 'neant' ? T('néant') : T('pas trouvé')]), hl: []};
        },
        dessin: modele,
        lire(v, ctx) {
            const R = ctx.R, {l, tri, k, moi, ecartes} = classes(v, ctx), c = [], vil = v.qui === 'village';
            if (l.length < 2) return {conclusions: [C('voir', 'vide', T('Relève au moins deux lignes'), T('Pour comparer, il faut un frère, une sœur ou un voisin de la même table.'))], phrase: ''};
            const vus = new Map(); l.forEach(x => vus.set(K.cle(x.nom), (vus.get(K.cle(x.nom)) || 0) + 1));
            const dbl = l.filter(x => vus.get(K.cle(x.nom)) > 1);
            if (dbl.length) c.push(C('att', 'homonymes', T('Deux fois le même nom'), T('{x} : deux personnes, ou une ligne recopiée deux fois ? Regarde les âges.', {x: et([...new Set(dbl.map(x => majNom(x.nom)))])})));
            const vides = l.filter(x => x.etat === 'somme' && !x.s);
            if (vides.length) c.push(C('att', 'sansomme', T('Une somme manque'), T('{x} : écris la somme, « néant » ou « pas trouvé ».', {x: et(vides.map(x => majNom(x.nom)))})));
            const abs = l.filter(x => x.etat === 'absent'), lus = l.filter(x => x.etat !== 'absent'), pauv = l.filter(x => x.etat === 'neant').length, y = Math.max(...l.map(x => x.an), 0);
            const preuve = tri.slice(0, 6).map(x => `${majNom(x.nom)} ${montant(x, ctx)}`).join(', ');
            if (vil) {
                if (moi && moi.etat !== 'absent') {
                    const rg = 1 + lus.filter(x => x !== moi && x.s > moi.s).length;
                    c.push(C('prob', 'rang', T('{n} : {r} sur {t}', {n: majNom(moi.nom), r: rg === 1 ? T('1er') : T('{n}e', {n: rg}), t: lus.length}), moi.s ? T('Ce rang nourrit « L’échelle du village », avec le métier et la signature.') : pauv > 1 ? T('Rien à déclarer, comme d’autres : {n} sur {t}. Pauvre pour son village, ou comme beaucoup ?', {n: pauv, t: lus.length}) : T('Personne d’autre ne laisse rien.'), {preuve}));
                } else c.push(C('att', 'rang', T('{nom} n’est pas sur la page', {nom: ctx.nom}), T('Vérifie l’année et la commune.'), {preuve}));
                c.push(C('sur', 'releve', T('Un relevé utile aux autres'), T('Range-le dans « Dépouillements » : tes prochaines recherches y trouveront les cousins et les voisins.'), {actions: [{a: 'moi', i: '🗃', t: T('Ranger dans Dépouillements'), faire: ranger}]}));
            } else {
                const [a, b] = k;
                if (a) c.push(C('prob', 'plus', T('{n} laisse le plus', {n: majNom(a.nom)}), !b ? T('{m}. Personne d’autre ne laisse de bien ici.', {m: montant(a, ctx)}) : a.s / b.s >= (num(R.ecart) || 1.5) ? T('{m}, {x} fois plus que {n}. La terre des parents est-elle restée là ? Le cadastre le dira.', {m: montant(a, ctx), x: nf(Math.round(a.s / b.s * 10) / 10), n: majNom(b.nom)}) : T('{m}, presque comme {n} : le partage a sans doute été égal.', {m: montant(a, ctx), n: majNom(b.nom)}), {preuve, actions: [{a: 'lire', cle: 'comptes', t: T('Suivre la terre au cadastre'), v: {}}]}));
                else c.push(C('voir', 'plus', T('Personne ne laisse rien ici'), T('La terre a pu être vendue ou donnée avant.'), {preuve, actions: [{a: 'lire', cle: 'tables', t: T('Lire la table des donations'), v: {table: 'donation'}}]}));
                if (abs.length) c.push(C('voir', 'absents', T('Pas dans la table : {x}', {x: et(abs.map(x => majNom(x.nom)))}), T('Un décès ailleurs, ou plus tard ? Essaie le bureau du conjoint, puis celui des enfants.'), {preuve, actions: abs.slice(0, 6).map(x => piste(T('La succession de {n}', {n: majNom(x.nom)}), T('Bureau du conjoint, puis celui des enfants, puis les années suivantes.')))}));
                else c.push(C('sur', 'absents', T('Tous sont trouvés'), (v.qui || 'fratrie') === 'fratrie' ? T('La fratrie relevée est au complet dans ce bureau.') : T('Tous ceux que tu as relevés sont dans la table.'), {preuve}));
            }
            if (ecartes) c.push(C('voir', 'petits', plural(ecartes, 'enfant mort petit non compté', 'enfants morts petits non comptés'), T('C’est ton réglage.')));
            if (R.unite === 'journees' && !journee(y, R)) c.push(C('att', 'journee', T('Le prix d’une journée manque'), T('Écris-le dans les réglages, en francs.')));
            const liste = k.map(x => T('{n} laisse {m}', {n: majNom(x.nom), m: montant(x, ctx)}));
            let phrase = vil ? T('Morts relevés au village : {n}.', {n: lus.length}) + (moi && moi.etat !== 'absent' ? ' ' + T('{m} : {s}.', {m: majNom(moi.nom), s: montant(moi, ctx)}) : '')
                : T('Parmi {g} : {x}.', {g: T(GROUPE[v.qui || 'fratrie'][1]), x: et(liste) || T('aucun ne laisse de bien ici')});
            if (abs.length && !vil) phrase += ' ' + T('Pas dans la table : {x}.', {x: et(abs.map(x => majNom(x.nom)))});
            return {conclusions: c, phrase};
        },
        sources: [FRIM('article 15 : la valeur déclarée est tirée du revenu'), {t: '« Néant » veut dire : rien de déclaré dans ce bureau', sur: false}],
        deja: [{t: '🗃 Dépouillements', p: 'garde le relevé, ligne par ligne', aller: {module: 'depouillements'}}, {t: '🪜 L’échelle du village', p: 'place ton ancêtre parmi ses voisins', aller: {outil: 'echelle'}}, FISC, {t: '🪙 Convertisseur d’autrefois', p: 'les sommes d’aujourd’hui', aller: {outil: 'monnaies'}}],
        reglages: [
            {k: 'unite', t: 'choix', l: 'Compter en', def: 'francs', choix: [['francs', 'francs', '✓ comme dans la table · ✗ peu parlant'], ['journees', 'journées de travail', '✓ parlant · ✗ un ordre de grandeur'], ['rang', 'rang', '✓ compare sans les sommes · ✗ cache les écarts']]},
            {k: 'monnaie', t: 'choix', l: 'Les sommes', def: 'epoque', choix: [['epoque', 'd’époque', '✓ exactes · ✗ peu parlantes'], ['auj', 'd’aujourd’hui', '✓ parlantes · ✗ à la louche']]},
            {k: 'jour', t: 'nombre', l: 'Prix d’une journée (0 : celui de l’époque)', def: 0, min: 0, max: 1000, pas: .1, unite: 'F'},
            {k: 'tri', t: 'choix', l: 'Trier par', def: 'somme', choix: [['somme', 'somme', '✓ on voit qui laisse le plus · ✗ l’ordre des âges se perd'], ['age', 'âge', '✓ l’aîné en tête · ✗ il faut les âges'], ['annee', 'année de mort', '✓ dans le temps · ✗ les sommes se comparent moins']]},
            {k: 'petits', t: 'case', l: 'Compter les enfants morts petits', def: false},
            {k: 'age_petit', t: 'nombre', l: 'Décès en bas âge : avant', def: 15, min: 1, max: 21, unite: 'ans'},
            {k: 'ecart', t: 'nombre', l: '« Bien plus » à partir de', def: 1.5, min: 1.1, max: 10, pas: .1, unite: 'fois'},
            {k: 'forme', t: 'choix', l: 'Le dessin', def: 'barres', choix: [['barres', 'barres', '✓ se compare d’un coup d’œil · ✗ long pour un village'], ['points', 'points', '✓ montre les années · ✗ les noms se serrent'], ['maisons', 'maisons', '✓ plaisant à montrer · ✗ 40 au plus']]},
            {k: 'coul', t: 'choix', l: 'Couleur des barres', def: 'moi', choix: [['moi', 'un ancêtre mis en valeur', '✓ on le repère · ✗ une seule personne'], ['toutes', 'toutes pareilles', '✓ neutre · ✗ rien ne ressort'], ['simple', 'noir et blanc', '✓ s’imprime bien · ✗ néant et absent se voient moins']]},
            {k: 'valeur', t: 'texte', l: 'Qui mettre en valeur (rien : la personne de la fiche)', def: '', max: 120},
        ],
        enplus: [
            {k: 'diagramme', i: '📊', t: 'Un vrai diagramme, à redessiner comme tu veux', si: (v, ctx) => !!modele(v, ctx), faire: async (v, ctx, api) => { await api.diagramme(modele(v, ctx), T('Ce que chacun laissait')); }},
            {k: 'carte', i: '🗺', t: 'Les sommes posées sur la carte, commune par commune', faire: async (v, ctx, api) => {
                const par = {}; for (const x of classes(v, ctx).l) { const n = txt(x.commune) || ctx.lieu?.n || ''; if (n) { par[n] = par[n] || {n, s: 0, l: 0}; par[n].s += x.s; par[n].l++; } }
                const noms = Object.keys(par); if (!noms.length) return {titre: T('La carte'), vide: T('Écris la commune de chaque ligne, dans « Plus de détails ».'), lignes: []};
                const r = await api.demander('comparer_lieux', {noms}), pts = arr(r?.lieux).filter(p => par[p.n]).map(p => ({...p, s: par[p.n].s}));
                return {titre: T('Commune par commune'), lignes: Object.values(par).map(p => ({t: p.n, p: `${T('{n} F', {n: nf(p.s)})} · ${plural(p.l, 'ligne', 'lignes')}`})), dessin: pts.length ? carte(pts) : null, texte: pts.length < noms.length ? T('Une commune sans point sur la carte n’est pas dessinée : place-la dans les lieux.') : ''};
            }},
            {k: 'releve', i: '🗃', t: 'Ranger ce relevé dans « Dépouillements »', si: (v, ctx) => rel(v, ctx).length > 1, faire: ranger},
        ],
        revue: {t: 'Les fratries à comparer', aide: 'Les frères et sœurs morts entre 1791 et 1968, au moins deux par famille.'},
        outils: {classes},
    });

    /* ═════════ 8. avant 1791 ═════════ */
    const REG = {controle: ['Contrôle des actes', 1693, 1791, 'les actes des notaires, sauf dans quelques provinces comme l’Alsace'], insinuation: ['Insinuation', 1703, 1791, 'donations, testaments, séparations, recopiés'], centieme: ['Centième denier', 1703, 1791, 'les terres et maisons qui changent de main'], enreg: ['Enregistrement', 1791, 9999, 'le bureau de « La mort vue par le fisc »']};
    const PAIE = {neveu: ['son neveu', 'un neveu'], frere: ['son frère', 'un frère'], acheteur: ['qui achète', 'un acheteur'], enfant: ['son enfant', 'un enfant'], autre: ['son héritier', 'un autre']};
    const livres = v => num(v.droit) + num(v.sols) / 20 + num(v.deniers) / 240;
    const somme8 = x => { const d = Math.round(x * 240), l = Math.floor(d / 240), s = Math.floor(d % 240 / 12), de = d % 12; return [l ? enLivres(l) : '', s ? plural(s, 'sol', 'sols') : '', de ? plural(de, 'denier', 'deniers') : ''].filter(Boolean).join(' ') || enLivres(0); };
    const ACTE8 = {contrat: ['Un contrat de mariage a existé', 'Un contrat de mariage'], testament: ['Un testament a existé', 'Un testament'], donation: ['Une donation a existé', 'Une donation'], vente: ['Une vente a existé', 'Une vente'], bail: ['Un bail a existé', 'Un bail'], autre: ['Un acte a existé', 'Un acte']};

    K.ajouter({
        cle: 'avant1791', n: 8, ico: '🪶', titre: 'Avant 1791, les registres du fisc', famille: 'fisc',
        aide: 'Le fisc existait déjà. D’après l’année, quel registre ouvrir, et comment lire sa ligne.',
        plus: 'souvent la seule trace d’un acte perdu', moins: 'écriture serrée, registres rarement en ligne',
        pour: ['personne'], annees: [1600, 1791], mots: 'contrôle des actes insinuation centième denier série C tribunal bailliage sénéchaussée ancien régime',
        champs: (v, ctx) => [
            {k: 'an', t: 'annee', l: 'Année'},
            {k: 'q', t: 'choix', l: 'Quel registre ?', def: 'controle', choix: Object.entries(REG).filter(([k]) => k !== 'enreg' && (k === v.q || !arr(ctx.R?.regs).length || ctx.R.regs.includes(k))).map(([k, x]) => [k, x[0]])},
            {k: 'date', t: 'texte', l: 'Jour écrit sur la ligne', ph: 'Ex. 8 mai', max: 40},
            {k: 'nom1', t: 'texte', l: v.q === 'centieme' ? 'Qui paie' : v.q === 'insinuation' ? 'Qui a écrit ou donné' : 'Les parties', ph: 'Ex. Durand Jean', max: 120},
            {k: 'nom2', t: 'texte', l: v.q === 'centieme' ? 'Le mort, ou le vendeur' : v.q === 'insinuation' ? 'Pour qui' : 'L’autre partie', max: 120},
            {k: 'acte', t: 'choix', l: 'Quel acte ?', def: 'contrat', si: () => v.q !== 'centieme', choix: [['contrat', 'un contrat de mariage'], ['testament', 'un testament'], ['donation', 'une donation'], ['vente', 'une vente'], ['bail', 'un bail'], ['autre', 'un autre acte']]},
            {k: 'notaire', t: 'texte', l: 'Notaire', ph: 'Ex. Valombre', max: 120, si: () => (v.q || 'controle') === 'controle'},
            {k: 'bien', t: 'texte', l: 'Le bien', ph: 'Ex. une maison au Mas', max: 200, si: () => v.q === 'centieme'},
            {k: 'droit', t: 'nombre', l: 'Droit payé, en livres', min: 0, max: 1e6, si: () => v.q === 'centieme'},
            {k: 'sols', t: 'nombre', l: 'Et en sols', min: 0, max: 19, si: () => v.q === 'centieme' && ctx.R?.monnaie === 'lsd'},
            {k: 'deniers', t: 'nombre', l: 'Et en deniers', min: 0, max: 11, si: () => v.q === 'centieme' && ctx.R?.monnaie === 'lsd'},
            {k: 'qui', t: 'choix', l: 'Qui paie ?', def: 'neveu', si: () => v.q === 'centieme', choix: Object.entries(PAIE).map(([k, x]) => [k, x[1]])},
        ],
        exemple: () => ({an: 1762, q: 'centieme', date: '8 mai', nom1: 'Durand Jean', nom2: 'Lacombe Pierre', bien: 'une maison au Mas', droit: 12, qui: 'neveu'}),
        exempleCtx: () => ({personne: {id: 0, first: 'Jean', last: 'DURAND', gender: 'male', naissance: {y: 1730}}, lieu: {id: 0, n: 'Le Mas'}}),
        remplir: ctx => { const p = ctx.personne; if (!p) return {}; const y = [p.deces?.y, ...arr(p.conjoints).map(c => c.union?.y)].find(x => x >= 1600 && x <= 1791); return {an: y || '', nom1: p.n, nom2: arr(p.conjoints)[0]?.n || ''}; },
        registre: (v, ctx) => {
            const y = num(v.an), q = REG[v.q] ? v.q : 'controle', ok = y >= REG[q][1] && y <= REG[q][2], page = arr(ctx.R.page).filter(c => txt(c.col));
            const d = [txt(v.date), y || ''].filter(Boolean).join(' '), n1 = txt(v.nom1) || '…', n2 = txt(v.nom2), bien = [txt(v.bien), n2 ? T('de {n}', {n: n2}) : ''].filter(Boolean).join(', ');
            const line = q === 'controle' ? [[n1, n2].filter(Boolean).join(' · '), txt(v.notaire), d] : q === 'insinuation' ? [n1, n2, d] : [`${n1}, ${T(PAIE[v.qui || 'neveu'][0])}`, bien, livres(v) ? somme8(livres(v)) : ''];
            const cols = page.length ? page.map(c => [txt(c.col), 1]) : {controle: [[T('Acte'), 215], [T('Notaire'), 150], [T('Date'), 170]], insinuation: [[T('Acte'), 215], [T('Pour qui'), 150], [T('Date'), 170]], centieme: [[T('Qui paie'), 170], [T('Bien'), 215], [SENS('Droit', 'duty'), 110]]}[q];
            const exist = {titre: y ? T('Ce qui existe en {y}', {y: String(y)}) : T('Les registres'), cols: [[T('Registre'), 150], [y ? T('En {y}', {y: String(y)}) : '', 330]], lignes: Object.entries(REG).filter(([k]) => !arr(ctx.R.regs).length || ctx.R.regs.includes(k)).map(([, x]) => [T(x[0]), !y ? '' : y >= x[1] && y <= x[2] ? `[[${T('✓ oui')}]] · ${T(x[3])}` : y < x[1] ? T('pas avant {y}', {y: String(x[1])}) : T('plus après 1791')])};
            return ok ? [{titre: T(REG[q][0]), cols, lignes: [line], hl: 0}, exist] : exist;
        },
        lire(v, ctx) {
            const R = ctx.R, y = num(v.an), q = REG[v.q] && v.q !== 'enreg' ? v.q : 'controle', long = R.long === 'longue', l = [], lieu = lieuDe(ctx);
            if (!y) return {conclusions: [C('att', 'an', T('Il manque l’année'), T('L’année dit quel registre existait.'))], phrase: ''};
            const exist = Object.values(REG).filter(x => y >= x[1] && y <= x[2]).map(x => T(x[0]));
            const trib = () => (R.tribunal ? [C('voir', 'tribunal', T('Vois aussi le tribunal royal'), T('Les donations étaient aussi insinuées au bailliage ou à la sénéchaussée : registres en série B.'), {actions: [piste(T('Les insinuations du tribunal royal'), T('Bailliage ou sénéchaussée de la commune, série B, vers {y}.', {y: String(y)}))]})] : []);
            if (y < 1693) return {conclusions: [C('voir', 'registre', T('Rien encore en {y}', {y: String(y)}), T('Il reste les notaires et les registres de la paroisse. Pour les donations, vois aussi le tribunal royal (bailliage ou sénéchaussée).'), {actions: [piste(T('Notaires et paroisse vers {y}', {y: String(y)}), T('Série E des Archives départementales, et les registres de la paroisse.'))]}), ...trib()], phrase: ''};
            if (y > 1791) return {conclusions: [C('voir', 'registre', T('Passe à l’enregistrement'), T('En 1791, un seul bureau remplace les trois registres. Les tables changent de nom.'), {actions: [{a: 'lire', cle: 'tables', t: T('Lire les tables d’après 1791'), v: {}}, {a: 'aller', bloc: 'fisc', t: T('La mort vue par le fisc')}]})], phrase: ''};
            if (y < REG[q][1]) return {conclusions: [C('voir', 'registre', T('{r} : pas avant {y}', {r: T(REG[q][0]), y: String(REG[q][1])}), T('En attendant, le contrôle des actes existe déjà.'), {actions: [{a: 'moi', i: '↪', t: T('Lire le contrôle des actes'), faire: async (v2, c2, api) => api.valeurs({q: 'controle'})}]}), ...trib()], phrase: ''};
            const jour = K.dateLue([txt(v.date), y].filter(Boolean).join(' ')), n1 = txt(v.nom1), n2 = txt(v.nom2), P1 = n1 ? majNom(n1) : '', P2 = n2 ? majNom(n2) : '', serieC = T('Série C des Archives départementales, bureau du contrôle, {y}.', {y: String(y)});
            let phrase = '';
            if (q === 'centieme') {
                const d = livres(v), p = v.qui || 'neveu', who = T(PAIE[p][0]), bien = txt(v.bien) || T('un bien');
                if (d) l.push(C('prob', 'bien', T('Un bien d’environ {n} livres', {n: nf(Math.round(d * 100))}), T('Le droit était d’un centième du bien : on a payé {d}, donc il valait 100 fois plus.', {d: somme8(d)}) + (long ? ' ' + T('C’est la valeur déclarée au commis : elle pouvait être basse.') : ''), {preuve: T('droit payé : {d}', {d: somme8(d)}), actions: [{a: 'note', ...qui(n2 || n1, ctx), t: T('Centième denier, {y}', {y: String(y)}), p: T('Bien d’environ {n} livres.', {n: nf(Math.round(d * 100))})}]}));
                else l.push(C('voir', 'bien', T('Le droit payé n’est pas écrit'), T('Il donne la valeur du bien : 100 fois le droit.')));
                if (p === 'acheteur') l.push(C('voir', 'mort', T('Une vente, pas un héritage'), T('L’acte de vente est chez un notaire, peu avant.'), {actions: [piste(T('L’acte de vente avant le {j}', {j: jour}), T('Minutes des notaires du lieu, série E.'))]}));
                else if (p === 'enfant') l.push(C('att', 'mort', T('Un enfant ne payait souvent pas ce droit'), T('Relis le lien entre celui qui paie et le mort.')));
                else l.push(C('prob', 'mort', n2 ? T('{n} n’avait sans doute plus d’enfant', {n: P2}) : T('Le mort n’avait sans doute plus d’enfant'), p === 'neveu' ? T('C’est un neveu qui hérite. Les enfants, eux, ne payaient souvent pas ce droit.') : p === 'frere' ? T('C’est un frère qui hérite. Les enfants, eux, ne payaient souvent pas ce droit.') : T('Un héritier paie ce droit. Les enfants, eux, ne le payaient souvent pas.'), {preuve: T('droit payé par {w}', {w: who}), actions: [{a: 'evt', ...qui(n2 || T('le mort'), ctx), tag: 'DEAT', date: K.dateAvant(y)}, {a: 'regarde', acte: 'death', y1: y - 2, y2: y, lieu, q: n2}]}));
                phrase = p === 'acheteur' ? T('{a} achète à {b} {bien}, avant le {j}.', {a: P1 || T('l’acheteur'), b: P2 || T('un vendeur'), bien, j: jour}) : T('{b} : décès avant le {j}. {w} {a} hérite de {bien}.', {b: P2 || T('Le propriétaire'), j: jour, w: p === 'neveu' ? T('Son neveu') : p === 'frere' ? T('Son frère') : p === 'enfant' ? T('Son enfant') : T('Son héritier'), a: P1, bien});
            } else if (q === 'controle') {
                const a = v.acte || 'contrat', [existe, un] = ACTE8[a] || ACTE8.autre, noms = [P1, P2].filter(Boolean).join(' · ');
                l.push(C('sur', 'acte', T(existe), (txt(v.notaire) ? T('Passé chez {n}, souvent quelques jours avant le {j}.', {n: txt(v.notaire), j: jour}) : T('Passé chez un notaire, souvent quelques jours avant le {j}.', {j: jour})) + ' ' + T('Même si l’original est perdu, cette ligne le prouve.'), {preuve: T('contrôlé le {j}', {j: jour}), actions: [{a: 'evt', ...qui(n1 || T('les parties'), ctx), tag: a === 'contrat' ? 'MARC' : 'EVEN', date: jour, t: T(un), p: noms}]}));
                l.push(C('voir', 'original', T('L’original chez le notaire'), T('Série E, même année. Il nomme les parties et les témoins.'), {actions: [piste(T('L’original chez le notaire'), txt(v.notaire) ? T('Minutes de {n}, série E, vers le {j}.', {n: txt(v.notaire), j: jour}) : serieC)]}));
                phrase = T('{a} : contrôlé le {j}, {x}.', {a: T(un), j: jour, x: noms || T('noms à recopier')});
            } else {
                if (v.acte === 'testament') l.push(C('prob', 'mort', n1 ? T('{n} vient sans doute de mourir', {n: P1}) : T('Le testateur vient sans doute de mourir'), n2 ? T('Son testament est recopié le {j}, pour {b}.', {j: jour, b: P2}) : T('Son testament est recopié le {j}.', {j: jour}), {preuve: T('insinué le {j}', {j: jour}), actions: [{a: 'evt', ...qui(n1 || T('le testateur'), ctx), tag: 'DEAT', date: K.dateAvant(y)}, {a: 'regarde', acte: 'death', y1: y - 1, y2: y, lieu, q: n1}]}));
                else l.push(C('sur', 'acte', T('L’acte est insinué le {j}', {j: jour}), T('Il a été recopié au bureau : il existait à cette date.'), {preuve: T('insinué le {j}', {j: jour})}));
                l.push(C('voir', 'page', T('Lis toute la page'), T('L’acte est souvent recopié en entier : il remplace un original perdu.'), {actions: [piste(T('Le registre des insinuations, {y}', {y: String(y)}), serieC)]}));
                phrase = v.acte === 'testament' ? T('Le testament de {a} est insinué le {j}.', {a: P1 || T('un habitant'), j: jour}) : T('Un acte de {a} est insinué le {j}.', {a: P1 || T('un habitant'), j: jour});
            }
            if (long) l.push(C('voir', 'comment', T('Comment trouver la ligne'), T('Cherche d’abord les tables du bureau, en série C : elles classent les noms. Puis va au registre, à la date donnée.') + ' ' + T('En {y}, existaient : {x}.', {y: String(y), x: et(exist)})));
            l.push(...trib());
            return {conclusions: l, phrase};
        },
        sources: [{t: 'Dictionnaire des domaines (1775) : contrôle des actes depuis 1693, insinuation et centième denier depuis 1703', url: 'https://archive.org/details/dictionnairerais01bosq', sur: true}, {t: 'Ces registres sont en série C des Archives départementales', sur: false}, {t: 'Loi des 5 et 19 décembre 1790 : l’enregistrement les remplace en 1791', sur: false}],
        deja: [{t: '🌍 Où chercher ?', p: 'donne déjà la série C', aller: {outil: 'ou_chercher'}}, {t: '🪙 Convertisseur d’autrefois', p: 'connaît les livres', aller: {outil: 'monnaies'}}, FISC],
        reglages: [
            {k: 'regs', t: 'cases', l: 'Les registres montrés', def: Object.keys(REG), choix: Object.entries(REG).map(([k, x]) => [k, x[0], '✓ montré dans le tableau · ✗ une ligne de plus'])},
            {k: 'long', t: 'choix', l: 'L’explication', def: 'courte', choix: [['courte', 'courte', '✓ va droit au but · ✗ peu d’aide'], ['longue', 'longue', '✓ dit comment trouver la ligne · ✗ plus à lire']]},
            {k: 'tribunal', t: 'case', l: 'Afficher aussi les insinuations du tribunal royal', def: false},
            {k: 'monnaie', t: 'choix', l: 'La monnaie', def: 'livres', choix: [['livres', 'livres seules', '✓ vite tapé · ✗ on perd les sols'], ['lsd', 'livres, sols et deniers', '✓ exact · ✗ trois cases']]},
            {k: 'page', t: 'lignes', l: 'Le modèle de page de ton bureau', av: true, max: 6, ajout: '＋ Une colonne', def: [], cols: [{k: 'col', t: 'texte', l: 'Titre de la colonne'}]},
        ],
        enplus: [
            {k: 'tribunal', i: '⚖️', t: 'Le tribunal d’avant 1790 de la commune', faire: async (v, ctx, api) => {
                const n = ctx.lieu?.n || ctx.personne?.naissance?.lieu || ''; if (!n) return {titre: T('Le tribunal d’avant 1790'), vide: T('Aucune commune sur cette fiche.'), lignes: []};
                const r = await api.demander('avant1791_tribunal', {lieu: n, id: ctx.lieu?.id || 0});
                return {titre: T('{lieu} en 1789', {lieu: n}), vide: T('Commune non retrouvée dans l’atlas d’avant 1790.'), lignes: arr(r?.lignes).map(x => ({t: x.t, p: x.p})), texte: arr(r?.lignes).length ? T('Les registres du tribunal sont en série B des Archives départementales.') : ''};
            }},
            {k: 'journees', i: '⛏', t: 'Les livres converties en journées de travail', si: v => v.q === 'centieme' && livres(v) > 0, faire: async (v, ctx) => {
                const y = num(v.an) || 1750, j = journee(y, ctx.R), d = livres(v);
                if (!j) return {titre: T('En journées de travail'), texte: T('Le salaire d’une journée n’est pas connu ici : utilise le Convertisseur d’autrefois.'), lignes: [{t: T('Convertisseur d’autrefois'), actions: [{a: 'aller', outil: 'monnaies', t: T('Ouvrir')}]}]};
                return {titre: T('En journées de travail'), texte: T('Une journée vers {y} : environ {j}.', {y: String(y), j: somme8(j)}), lignes: [{t: T('Le droit payé'), p: plural(Math.round(d / j), 'journée', 'journées')}, {t: T('Le bien'), p: plural(Math.round(d * 100 / j), 'journée', 'journées')}]};
            }},
        ],
        revue: {t: 'Les ancêtres d’avant 1791 à chercher au fisc', aide: 'Mariés ou morts entre 1693 et 1791 : le contrôle des actes et le centième denier peuvent en parler.'},
    });

    /* ═════════ 23. « Enregistré à…, folio…, case… » ═════════ */
    const ACT23 = {vente: ['La vente', 'le vendeur, l’acheteur, le bien et le prix'], contrat: ['Le contrat de mariage', 'les époux, leurs parents et la dot'], testament: ['Le testament', 'celui qui donne et ceux qui reçoivent'], bail: ['Le bail', 'le propriétaire, le fermier et la durée']};
    /** la petite ligne telle qu'elle est écrite : « Enregistré à Villeneuve le 12 mai 1824 fo 32 vo case 4, reçu cinq francs » */
    function petite(s) {
        const t = txt(s), g = re => (t.match(re) || [])[1]?.trim() || '';
        return {bur: g(/(?:enregistr[ée]e?|enreg\.?|enr\.?)\s+(?:à|a|au bureau de)\s+(.+?)(?=\s+(?:le|ce)\s|\s*,|\s+f(?:o\b|°|ᵒ|olio)|$)/i), enr: g(/\b(?:le|ce)\s+(\d{1,2}(?:er)?\s+[^\s,.]+\s+(?:\d{4}|an\s+[IVX]+))/i),
            fol: g(/(?:^|\s)(?:folio|f[o°ᵒ])\.?\s*(\d+(?:\s*(?:v[o°ᵒ]|r[o°ᵒ]|verso|recto))?)/i), cas: g(/(?:^|\s)(?:case|cse|cᵉ|c°)\.?\s*(\d+)/i), droit: g(/\bre[çc]u\s+(.+?)(?=[.;]|\s+sign|$)/i)};
    }
    const val23 = (v, R) => { const p = !R || R.abrev ? petite(v.ligne) : {}; return {bur: txt(v.bur) || p.bur || '', enr: txt(v.enr) || p.enr || '', fol: txt(v.fol) || p.fol || '', cas: txt(v.cas) || p.cas || '', droit: txt(v.droit) || p.droit || '', act: txt(v.act)}; };

    K.ajouter({
        cle: 'enregistre', n: 23, ico: '🖋', titre: '« Enregistré à…, folio…, case… »', famille: 'fisc',
        aide: 'Au bas d’un acte de notaire, la petite ligne donne la date, le bureau et la page d’un second registre.',
        plus: 'un résumé de l’acte existe, même si l’original a disparu', moins: 'écriture minuscule, souvent abrégée',
        pour: ['personne', 'couple'], annees: [1791, 1968], mots: 'enregistré folio case receveur quittance notaire acte perdu série Q',
        champs: [
            {k: 'q', t: 'choix', l: 'Quel acte ?', def: 'vente', choix: [['vente', 'une vente'], ['contrat', 'un contrat de mariage'], ['testament', 'un testament'], ['bail', 'un bail']]},
            {k: 'act', t: 'date', l: 'Signé le', ph: 'Ex. 3 mai 1824'},
            {k: 'mort', t: 'date', l: 'Mort du testateur le', si: v => v.q === 'testament'},
            {k: 'enr', t: 'date', l: 'Enregistré le', ph: 'Ex. 12 mai 1824'},
            {k: 'bur', t: 'texte', l: 'Bureau de', max: 80, modele: true, ph: 'Ex. Villeneuve'},
            {k: 'fol', t: 'texte', l: 'Folio', max: 20, ph: 'Ex. 32'}, {k: 'cas', t: 'texte', l: 'Case', max: 20, ph: 'Ex. 4'},
            {k: 'droit', t: 'texte', l: 'Reçu', max: 120, ph: 'Ex. cinq francs'},
            {k: 'deux', t: 'case', l: 'Deux droits payés, et pas un seul'},
            {k: 'resid', t: 'choix', l: 'Le notaire habite', def: '', vide: true, choix: [['', 'je ne sais pas'], ['ici', 'la commune du bureau'], ['ailleurs', 'une autre commune']]},
            {k: 'prix', t: 'nombre', l: 'Prix écrit dans l’acte, en francs', min: 0, max: 1e8, si: v => (v.q || 'vente') === 'vente', plus: true},
            {k: 'notaire', t: 'texte', l: 'Notaire', max: 120, plus: true},
            {k: 'ligne', t: 'long', l: 'Ou la petite ligne telle qu’elle est écrite', plus: true, large: true, ph: 'Enregistré à Villeneuve le 12 mai 1824 fo 32 case 4, reçu cinq francs'},
        ],
        exemple: () => ({q: 'vente', act: '3 mai 1824', enr: '12 mai 1824', bur: 'Villeneuve', fol: '32', cas: '4', droit: 'cinq francs', notaire: 'Mᵉ Valombre'}),
        remplir: ctx => ({bur: ctx.lieu?.n || ''}),
        registre: (v, ctx) => {
            const x = val23(v, ctx.R), a = ACT23[v.q] || ACT23.vente, g = arr(ctx.R.garde), m = (k, s) => (s ? (!g.length || g.includes(k) ? `[[${s}]]` : s) : '…');
            return {titre: T('Au bas de l’acte'), texte: T('{q}, devant {n}, {d}… Enregistré à {b} le {e}, folio {f}, case {c}. Reçu {r}. Signé : le receveur.', {q: T(a[0]), n: txt(v.notaire) || '…', d: x.act || '…', b: m('bur', x.bur), e: m('date', x.enr), f: m('folio', x.fol), c: m('case', x.cas), r: m('droit', x.droit)})};
        },
        lire(v, ctx) {
            const R = ctx.R, x = val23(v, R), q = ACT23[v.q] ? v.q : 'vente', [titre, quoi] = ACT23[q], l = [], a = date(x.act), b = date(x.enr), bur = x.bur || '?', g = arr(R.garde);
            if (!x.act && !x.enr && !x.bur && !x.fol) return {conclusions: [C('voir', 'resume', T('Recopie la petite ligne'), T('Elle est au bas de l’acte, ou dans la marge : « Enregistré à… ».'))], phrase: ''};
            if (R.abrev && txt(v.ligne)) l.push(C('voir', 'lu', T('Ce que dit la petite ligne'), [x.bur && T('bureau : {x}', {x: x.bur}), x.enr && T('le {x}', {x: x.enr}), x.fol && T('folio {x}', {x: x.fol}), x.cas && T('case {x}', {x: x.cas}), x.droit && T('reçu {x}', {x: x.droit})].filter(Boolean).join(' · ') || T('Rien de reconnu : écris-le dans les cases.'), {preuve: K.court(txt(v.ligne), 80)}));
            const ref = [x.fol ? T('folio {x}', {x: x.fol}) : '', x.cas ? T('case {x}', {x: x.cas}) : ''].filter(Boolean).join(', ');
            const garde = [g.includes('bur') && x.bur, g.includes('date') && x.enr, g.includes('folio') && x.fol && T('folio {x}', {x: x.fol}), g.includes('case') && x.cas && T('case {x}', {x: x.cas}), g.includes('droit') && x.droit && T('reçu {x}', {x: x.droit})].filter(Boolean).join(', ');
            l.push(C('voir', 'resume', T('Un résumé existe ailleurs'), ref ? T('Au bureau de {b}, le registre des actes de notaires donne, au {r} : {q}. Utile si l’original est perdu ou illisible.', {b: bur, r: ref, q: T(quoi)}) : T('Au bureau de {b}, le registre des actes de notaires donne : {q}. Utile si l’original est perdu ou illisible.', {b: bur, q: T(quoi)}),
                {preuve: T('Enregistré à {b}', {b: bur}) + (ref ? `, ${ref}` : ''), actions: [piste(T('Le résumé au bureau de {b}', {b: bur}), [T('Registre des actes de notaires, série 3 Q.'), ref, x.enr].filter(Boolean).join(' · ')), ...(garde ? [{a: 'note', t: T('Enregistrement de l’acte'), p: garde}] : [])]}));
            if (x.act && !a) l.push(C('att', 'date-acte', T('Date de l’acte illisible'), T('Écris-la comme « 12 mai 1824 ».')));
            if (x.enr && !b) l.push(C('att', 'date-enr', T('Date d’enregistrement illisible'), T('Écris-la comme « 12 mai 1824 ».')));
            if ((b || a) && (b || a).y < 1791) l.push(C('att', 'avant', T('Avant 1791 : le contrôle des actes'), T('L’enregistrement commence en 1791.'), {actions: [{a: 'lire', cle: 'avant1791', t: T('Lire avant 1791'), v: {an: (b || a).y, q: 'controle'}}]}));
            if (q === 'testament') {
                const m = date(v.mort), mo = m && b ? K.mois(m, b) : null;
                if (mo == null) l.push(C('voir', 'delai', T('Un testament s’enregistre après la mort'), T('Dans les trois mois : la date d’enregistrement encadre le décès.'), {actions: b ? [{a: 'evt', qui: 'moi', tag: 'DEAT', date: K.dateEntre(plus(b, {mois: -3}).y, b.y)}] : []}));
                else if (mo < 0) l.push(C('att', 'delai', T('Une date est mal lue'), T('Un testament ne s’enregistre qu’après la mort.')));
                else if (mo > 3 || (mo === 3 && m.d && b.d && b.d > m.d)) l.push(C('att', 'delai', T('Enregistré tard'), T('Plus de trois mois après la mort : en retard, ou une date mal lue.')));
                else l.push(C('sur', 'delai', T('Dans les délais'), T('La loi donnait trois mois après la mort.')));
            } else if (a && b) {
                const j = K.jours(a, b), ici = num(R.d_ici) || 10, loin = num(R.d_ailleurs) || 15, lim = v.resid === 'ici' ? ici : v.resid === 'ailleurs' ? loin : Math.max(ici, loin);
                if (j == null) l.push(C('voir', 'delai', T('Délai à compter'), T('Écris les deux dates avec le jour.')));
                else if (j < 0) l.push(C('att', 'delai', T('Une date est mal lue'), T('L’acte ne peut pas être enregistré avant d’être signé.')));
                else {
                    const t = j ? plural(j, 'jour après la signature', 'jours après la signature') : T('Enregistré le jour même'), pr = T('du {a} au {b}', {a: dit(a), b: dit(b)});
                    if (v.resid === 'ailleurs' && j <= loin) l.push(C('sur', 'delai', t, T('Dans les délais : la loi donnait {n} jours à un notaire d’une autre commune que le bureau.', {n: loin}), {preuve: pr}));
                    else if (j <= Math.min(ici, lim)) l.push(C('sur', 'delai', t, T('Dans les délais : la loi donnait {n} jours au notaire installé là où était le bureau.', {n: ici}), {preuve: pr}));
                    else if (j <= lim) l.push(C('prob', 'delai', t, T('{n} jours, c’était le délai d’un notaire installé dans une autre commune que le bureau.', {n: loin}), {preuve: pr}));
                    else l.push(C('att', 'delai', t, T('Plus que les {n} jours permis : en retard, ou une date mal lue.', {n: lim}), {preuve: pr}));
                }
            } else l.push(C('voir', 'delai', T('Il manque une date'), T('La date de l’acte et celle de l’enregistrement se vérifient l’une l’autre.')));
            if (R.taux && q === 'vente' && num(v.prix) && b) {
                const t = arr(R.taux_l).map(o => ({de: num(o.de), a: num(o.a) || 9999, t: num(o.t)})).find(o => o.t && b.y >= o.de && b.y <= o.a), paye = K.nombre(x.droit);
                if (t) { const du = num(v.prix) * t.t / 100; l.push(C('prob', 'droit', T('Droit attendu : environ {n} francs', {n: nf(Math.round(du * 100) / 100)}), T('{t} % du prix.', {t: nf(t.t)}) + ' ' + (paye == null ? T('Compare avec la somme « Reçu ».') : Math.abs(paye - du) <= du * .15 ? T('La somme payée va avec le prix.') : T('La somme payée ne va pas avec le prix : un chiffre mal lu, ou un autre droit en plus.')), {preuve: T('prix : {n} francs', {n: nf(num(v.prix))})})); }
                else l.push(C('voir', 'droit', T('Taux à écrire pour {y}', {y: String(b.y)}), T('Le taux a changé avec les années : ajoute le tien dans les réglages.')));
            }
            if (v.deux) l.push(C('voir', 'deux', T('L’acte fait plusieurs choses à la fois'), T('Chaque partie avait son droit, et le receveur devait les écrire une par une : cherche une donation, une dette ou un partage dans le texte.'), {preuve: T('deux droits payés')}));
            l.push(C('voir', 'inverse', T('Dans l’autre sens aussi'), T('Avec les tables du bureau, tu retrouves la date et le notaire d’un acte dont tu ne connais que les noms.'), {actions: [{a: 'lire', cle: 'tables', t: T('Ouvrir les tables du bureau'), v: {table: q === 'contrat' ? 'contrat' : q === 'testament' ? 'testament' : q === 'bail' ? 'bail' : 'vente'}}]}));
            const V = {q: T(titre), a: a ? dit(a) : '', b: bur, e: b ? dit(b) : '', r: ref ? `, ${ref}` : ''};
            const phrase = a && b ? (q === 'vente' ? T('{q} du {a} est enregistrée à {b} le {e}{r}.', V) : T('{q} du {a} est enregistré à {b} le {e}{r}.', V)) : q === 'vente' ? T('{q} est enregistrée à {b}{r}.', V) : T('{q} est enregistré à {b}{r}.', V);
            return {conclusions: l, phrase};
        },
        sources: [FRIM('article 20 : dix jours, ou quinze, pour les notaires'), FRIM('article 57 : la mention sur l’acte, avec la date, le folio, le numéro et les droits'), FRIM('article 21 : les testaments, trois mois après la mort'), FRIM('article 69 : les taux (4 francs pour 100 sur une vente de maison ou de terre, à l’origine)')],
        deja: [{t: '📒 Répertoire des notaires', p: 'les actes rangés par notaire', aller: {outil: 'notaires'}}, {t: '🧾 La mort vue par le fisc', p: 'le même bureau, série 3 Q', aller: {bloc: 'fisc'}}],
        reglages: [
            {k: 'garde', t: 'cases', l: 'Ce que l’app garde de la petite ligne', def: ['bur', 'date', 'folio', 'case'], choix: [['bur', 'le bureau', '✓ dit où chercher · ✗ changé de nom parfois'], ['date', 'la date', '✓ encadre l’acte · ✗ à relire'], ['folio', 'le folio', '✓ droit à la page · ✗ souvent abrégé'], ['case', 'la case', '✓ droit à la ligne · ✗ écriture minuscule'], ['droit', 'le droit payé', '✓ se compare au prix · ✗ somme à relire']]},
            {k: 'd_ici', t: 'nombre', l: 'Délai du notaire de la commune du bureau', def: 10, min: 1, max: 90, unite: 'jours', regle: true},
            {k: 'd_ailleurs', t: 'nombre', l: 'Délai d’un notaire d’une autre commune', def: 15, min: 1, max: 90, unite: 'jours', regle: true},
            {k: 'abrev', t: 'case', l: 'Lire « fo », « vo », « Cse », « Reçu » dans la ligne écrite', def: true},
            {k: 'taux', t: 'case', l: 'Calculer si le droit payé va avec le prix', def: true},
            {k: 'taux_l', t: 'lignes', l: 'Le droit sur une vente de maison ou de terre', regle: true, av: true, max: 12, ajout: '＋ Une époque', def: [{de: 1798, a: 1815, t: 4}], cols: [{k: 'de', t: 'annee', l: 'De'}, {k: 'a', t: 'annee', l: 'À'}, {k: 't', t: 'nombre', l: 'Taux', min: 0, max: 50, pas: .1, unite: '%'}]},
            {k: 'grouper', t: 'case', l: 'Regrouper les actes passés au même bureau', def: false},
        ],
        enplus: [
            {k: 'inverse', i: '🔁', t: 'Du nom vers la date et le notaire', faire: async (v, ctx) => ({titre: T('Le bureau, lu dans l’autre sens'), texte: T('Les tables du bureau classent les noms : elles donnent la date et le notaire.'),
                lignes: [['contrat', T('Table des contrats de mariage')], ['vente', T('Tables des vendeurs et des acheteurs')], ['testament', T('Table des testaments')], ['bail', T('Table des baux')]].map(([k, t]) => ({t, actions: [{a: 'lire', cle: 'tables', t: T('Lire'), v: {table: k, l: [{n1: ctx.personne?.n || ''}]}}, piste(T('{t} : {nom}', {t, nom: ctx.nom}), T('Au bureau de {b}, série 3 Q.', {b: val23(v, ctx.R).bur || '?'}))]}))})},
            {k: 'bureau', i: '🏛', t: 'Les actes de ta base passés au même bureau', si: (v, ctx) => !!ctx.R.grouper && !!val23(v, ctx.R).bur, faire: async (v, ctx, api) => {
                const b = val23(v, ctx.R).bur, r = await api.demander('enregistre_bureau', {bureau: b});
                return {titre: T('Au bureau de {b}', {b}), vide: T('Aucun acte de ta base ne cite ce bureau.'), lignes: arr(r?.lignes).map(x => ({t: x.titre, p: x.date, person_id: x.person_id || 0}))};
            }},
        ],
        revue: {t: 'Les actes de notaire dont le bureau garde un résumé', aide: 'Les actes rangés dans « Héritages et successions » et les contrats de mariage de ta base, après 1791.'},
        outils: {petite},
    });
})(typeof window !== 'undefined' ? window : globalThis);
