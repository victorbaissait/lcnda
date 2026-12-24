/* LCNDA — 🗃 « Les archives qui parlent », idée 9 : 🪦 « Feu », présent, consentant (modèle des autres lectures ; sans navigateur).
 * Les actes des enfants disent si le père ou la mère vivait encore : lus tous ensemble, ils encadrent sa mort. Une contradiction se voit.
 * Et celui qui consent au mariage dit qui vit encore. Lecture d'UN acte : l'Atelier de transcription le fait déjà (lib/transcription_actes.php).
 * Les âges du consentement : les lois déjà vérifiées de « ⚖️ Ce que la loi disait » (assets/data/dp-lois.json), à changer dans les réglages. */
(function (root) {
    'use strict';
    const K = root.LCNDA_ARCHIVES_PARLENT || (typeof require === 'function' ? require('./app-archives-parlent-core.js') : null); if (!K) return;
    const {T, C, plural, plat, date, dit, selon} = K;
    const VIE = ['present', 'ecrit', 'vivant'], MORT = ['feu', 'veuf'];

    /* ═════════ les mots de l'acte ═════════ */
    const liste = s => String(s || '').split(/[,;\n]/).map(plat).filter(Boolean);
    const trouve = (t, l) => l.find(m => new RegExp(`(^|[^a-z])${m.replace(/[^a-z0-9' -]/g, '')}(?![a-z])`).test(t)) || '';
    /** « fils de feu Antoine Durand et de Marie Lacombe, présente et consentante » → pour Antoine : {e: 'feu', mot: 'feu'}, pour Marie : {e: 'present', mot: 'presente'} */
    function reconnaitre(mots, p, R) {
        const t = plat(mots), morts = liste(R.mots_mort), vies = liste(R.mots_vie), rien = {e: '', mot: ''}; if (!t) return rien;
        const etat = (m, v) => (m && v ? {e: '?', mot: m} : m ? {e: 'feu', mot: m} : v ? {e: /ecrit|procuration/.test(t) ? 'ecrit' : 'present', mot: v} : null);
        const f = plat(p?.first).split(' ')[0], i = f ? t.search(new RegExp(`(^|[^a-z])${f.replace(/[^a-z-]/g, '')}(?![a-z])`)) : -1; if (i < 0) return etat(trouve(t, morts), trouve(t, vies)) || rien;
        const bords = [' et de ', ' et d\'', ' et feu', ';'], av = Math.max(0, ...bords.map(b => t.lastIndexOf(b, i))), ap = Math.min(t.length, ...bords.map(b => t.indexOf(b, i + f.length)).filter(x => x > 0)); // le bout de phrase qui parle de lui
        const seul = t.slice(av, ap), r = etat(trouve(seul, morts), trouve(seul, vies)); if (r) return r;
        const pl = l => trouve(t, l.filter(m => !/[ s]/.test(m.slice(-1)) && !m.includes(' ')).map(m => m + 's')); return etat(pl(morts), pl(vies)) || rien; // « … tous deux décédés », « présents et consentants », « fils de défunts … »
    }

    /* ═════════ les actes, dans l'ordre ═════════ */
    const QUOI = {
        mariage: n => (n ? T('mariage de {nom}', {nom: n}) : T('mariage d’un enfant')), petit: n => (n ? T('baptême de {nom}', {nom: n}) : T('baptême d’un petit-enfant')), deces: n => (n ? T('décès de {nom}', {nom: n}) : T('décès d’un enfant')),
        conjoint: n => (n ? T('remariage avec {nom}', {nom: n}) : T('remariage de son conjoint')), contrat: n => (n ? T('contrat de mariage de {nom}', {nom: n}) : T('contrat de mariage')), autre: n => n || T('un autre acte'),
    };
    const MOI = p => (p?.gender === 'female' ? 'mere' : 'pere');
    /** a est sûrement avant b */
    const avant = (a, b) => a.y < b.y || (a.y === b.y && ((a.m && b.m && a.m < b.m) || (a.m && a.m === b.m && a.d && b.d && a.d < b.d)));
    function actes(v, ctx) {
        const P = ctx.personne, R = ctx.R, moi = MOI(P);
        return K.arr(v.actes).map((l, i) => {
            const d = date(l.date), lu = !l.dit && l.mots ? reconnaitre(l.mots, P, R) : {e: '', mot: ''}; let e = l.dit || lu.e, par = '';
            if ((!e || e === 'rien') && l.quoi === 'mariage' && [moi, 'deux'].includes(l.cons)) { e = 'present'; par = 'cons'; }
            return {id: l.id || i + 1, l, d, y: d?.y || 0, t: (QUOI[l.quoi] || QUOI.autre)(l.nom), e, par, mot: lu.mot, vit: VIE.includes(e) && K.arr(R.croire).includes(e), mort: MORT.includes(e), place: l.quoi === 'mariage' && !!l.cons && ![moi, 'deux'].includes(l.cons) && !(l.cons === 'pere' && moi === 'mere')};
        }).sort((a, b) => (a.y || 9999) - (b.y || 9999) || (a.d?.m || 0) - (b.d?.m || 0) || (a.d?.d || 0) - (b.d?.d || 0));
    }
    /** ce que les actes disent ensemble : le dernier où il vit, le premier où il est « feu », la contradiction */
    function cadre(v, ctx) {
        const A = actes(v, ctx).filter(a => a.y), vit = A.filter(a => a.vit), feu = A.filter(a => a.mort), d = vit[vit.length - 1] || null, f = feu[0] || null, faux = d && f && avant(f.d, d.d) ? [f, d] : null;
        const doute = !f && ctx.R.deduire ? A.find(a => a.place && !a.vit && (!d || avant(d.d, a.d))) || null : null; // quelqu'un d'autre consent à sa place
        return {A, d, f, faux, doute};
    }
    /** à quel âge on se marie sans l'accord des parents, d'après les lois de l'époque (réglage) */
    function loi(d, sexe, R) {
        let r = null; for (const x of K.arr(R.ages)) { const q = date(x.de); if (q && !avant(d, q) && (!r || !avant(q, r.q))) r = {q, ...x}; }
        return r ? {n: Number(sexe === 'fille' ? r.fille : r.fils) || 0, de: r.q} : null;
    }

    K.ajouter({
        cle: 'feu', n: 9, ico: '🪦', titre: '« Feu », présent, consentant', famille: 'actes',
        aide: 'Les actes des enfants disent si le père ou la mère vivait encore. Lus ensemble, ils encadrent sa mort.',
        plus: 'marche avec les actes que tu as déjà', moins: 'un curé oubliait parfois d’écrire « feu »',
        pour: ['personne'], annees: [1579, 1974], mots: 'feu défunt vivant consentement parents mariage décès veuf veuve',
        champs: [
            {k: 'actes', t: 'lignes', l: 'Les actes qui parlent de cette personne', ajout: '＋ Un acte', max: 40, large: true, def: [], neuf: () => ({quoi: 'mariage'}), cols: [
                {k: 'date', t: 'date', l: 'Date', ph: 'Ex. 1814'},
                {k: 'quoi', t: 'choix', l: 'Quel acte ?', def: 'mariage', choix: [['mariage', 'Mariage d’un enfant'], ['petit', 'Naissance ou baptême d’un petit-enfant'], ['deces', 'Décès d’un enfant'], ['conjoint', 'Remariage de son conjoint'], ['contrat', 'Contrat de mariage'], ['autre', 'Un autre acte']]},
                {k: 'nom', t: 'texte', l: 'De qui ?', ph: 'Ex. Marie', max: 80},
                {k: 'dit', t: 'choix', l: 'Que dit l’acte de cette personne ?', vide: true, choix: [['', 'pas encore lu'], ['present', 'présent ou consentant'], ['ecrit', 'consent par écrit'], ['vivant', 'dit vivant'], ['feu', 'dit « feu », défunt'], ['veuf', 'son conjoint est dit veuf'], ['rien', 'rien d’écrit']]},
                {k: 'mots', t: 'texte', l: 'Ou recopie les mots', ph: 'Ex. fils de feu Antoine Durand', aide: 'L’app reconnaît « feu », « défunt », « présent »…', plus: true},
                {k: 'cons', t: 'choix', l: 'Qui consent ?', vide: true, si: l => l.quoi === 'mariage', choix: [['', 'pas noté'], ['pere', 'son père'], ['mere', 'sa mère'], ['deux', 'son père et sa mère'], ['gp', 'un grand-parent'], ['conseil', 'le conseil de famille']]},
                {k: 'sexe', t: 'choix', l: 'Qui se marie ?', vide: true, si: l => l.quoi === 'mariage', choix: [['', 'je ne sais pas'], ['fils', 'un fils'], ['fille', 'une fille']]},
                {k: 'age', t: 'nombre', l: 'Son âge', min: 12, max: 90, unite: 'ans', si: l => l.quoi === 'mariage'},
            ]},
        ],
        exemple: () => ({actes: [{date: '1808', quoi: 'mariage', nom: 'Jean', dit: 'present', sexe: 'fils'}, {date: '1814', quoi: 'mariage', nom: 'Marie', dit: 'vivant', sexe: 'fille'}, {date: '1821', quoi: 'petit', nom: '', dit: 'rien'},
            {date: '1829', quoi: 'mariage', nom: 'Pierre', dit: 'feu', cons: 'mere', sexe: 'fils', age: 23}]}),
        exempleCtx: () => ({personne: {id: 0, first: 'Antoine', last: 'DURAND', gender: 'male', naissance: {y: 1770}}, lieu: {id: 0, n: 'Villeneuve'}}),
        remplir: ctx => ({actes: K.arr(ctx.personne?.enfants).flatMap(e => K.arr(e.unions).filter(u => u.y).map(u => ({date: u.date || String(u.y), quoi: 'mariage', nom: e.first, dit: '', sexe: selon(e, 'fils', 'fille', ''), age: e.naissance?.y && u.y - e.naissance.y >= 12 && u.y - e.naissance.y <= 90 ? u.y - e.naissance.y : ''}))).sort((a, b) => K.an(a.date) - K.an(b.date)).slice(0, 40)}),
        registre: (v, ctx) => {
            const dits = {present: T('présent et consentant'), ecrit: T('consent par écrit'), vivant: T('dit vivant'), feu: T('dit « feu »'), veuf: T('son conjoint est veuf'), rien: '—', '?': T('à relire')}, A = actes(v, ctx), {d, f} = cadre(v, ctx), n = ctx.personne?.first || '';
            return A.length ? {cols: [[T('Année'), 70], [T('Acte'), 220], [n ? T('Ce qu’il dit de {nom}', {nom: n}) : T('Ce qu’il dit'), 230]], lignes: A.map(a => [a.d ? a.d.label || String(a.y) : a.l.date || '?', a.t, a.l.mots && a.mot ? a.l.mots : MORT.includes(a.e) || a.vit ? `[[${dits[a.e]}]]` : dits[a.e] || '…']), hl: A.map((a, i) => (a === d || a === f || (d && a.id === d.id) || (f && a.id === f.id) ? i : -1)).filter(i => i >= 0)} : null;
        },
        dessin: (v, ctx) => {
            if (ctx.R.frise === 'phrase') return null; const {A, d, f, faux} = cadre(v, ctx); if (faux || (!d && !f)) return null;
            const m = Math.max(1, Number(ctx.R.marge) || 2), y0 = A[0].y, y1 = A[A.length - 1].y, qui = ctx.personne;
            return {forme: 'frise', titre: selon(qui, T('Quand est-il mort ?'), T('Quand est-elle morte ?'), T('Quand est morte cette personne ?')), de: y0 - m, a: y1 + m, etat: y => (d && y < d.y ? '' : f && y > f.y ? 'mort' : 'prob'),
                legende: {'': T('vivant'), prob: T('possible'), mort: T('déjà mort')}, reperes: A.map(a => ({y: a.y, t: a.l.nom || a.t}))};
        },
        lire(v, ctx) {
            const P = ctx.personne, R = ctx.R, nom = ctx.nom, moi = MOI(P), l = [], tous = actes(v, ctx), {d, f, faux, doute} = cadre(v, ctx); let phrase = '';
            const lieu = ctx.lieu?.id ? ctx.lieu : P?.naissance?.lieu_id ? {id: P.naissance.lieu_id, n: P.naissance.lieu} : undefined, ici = ctx.lieu?.n || '';
            const fdate = P?.deces?.date ? date(P.deces.date) : null, su = fdate && !fdate.kind ? fdate : null; // sa mort est déjà sur sa fiche, à une vraie date
            if (!tous.length) return {conclusions: [C('voir', 'mort', T('Rien à encadrer'), T('Ajoute les actes de ses enfants : mariages, baptêmes, décès. Chacun dit si {nom} vivait encore.', {nom}))], phrase: ''};
            for (const a of tous) if (!a.d && a.l.date) l.push(C('att', `date-${a.id}`, T('Je ne lis pas la date « {d} »', {d: a.l.date}), K.pasDate(a.l.date)));
            for (const a of tous) if (a.e === '?') l.push(C('att', `mots-${a.id}`, T('« {mots} » : vivant ou mort ?', {mots: K.court(a.l.mots, 60)}), T('Les deux se lisent dans la même phrase. Choisis toi-même ce que l’acte dit.')));
            // 1. l'encadrement
            if (faux) {
                const [x, y] = faux; l.push(C('att', 'mort', T('Deux actes se contredisent'), T('« Feu » en {a} ({x}), mais en vie en {b} ({y}). Une erreur du curé ou du maire, ou deux personnes du même nom.', {a: String(x.y), x: x.t, b: String(y.y), y: y.t}),
                    {preuve: `${x.y} : ${x.t} · ${y.y} : ${y.t}`, actions: [{a: 'question', t: T('Relire les actes de {a} et de {b}', {a: String(x.y), b: String(y.y)}), p: T('D’après le premier, {nom} ne vit plus ; d’après le second, si.', {nom})}, {a: 'hypothese', t: T('Deux personnes du nom de {nom} ?', {nom}), p: T('Les actes de {a} et de {b} ne parlent peut-être pas de la même personne.', {a: String(x.y), b: String(y.y)})}]}));
                phrase = T('Les actes de {a} et de {b} ne disent pas la même chose sur {nom}.', {a: String(x.y), b: String(y.y), nom});
            } else if (d && (f || doute)) {
                const g = f || doute, a = d.y, b = g.y, sur = !!f, ec = b - a, jour = a === b && d.d.d && g.d.d;
                const V = {a: String(a), b: String(b), x: d.t, y: g.t, n: ec, nom, da: dit(d.d), db: dit(g.d)}; // le même an, deux jours connus : on dit les jours
                l.push(C(sur ? 'sur' : 'prob', 'mort', sur && jour ? selon(P, T('Mort entre le {da} et le {db}', V), T('Morte entre le {da} et le {db}', V)) : sur && a === b ? selon(P, T('Mort en {a}', V), T('Morte en {a}', V)) : sur ? selon(P, T('Mort entre {a} et {b}', V), T('Morte entre {a} et {b}', V)) : a === b ? selon(P, T('Sans doute mort en {a}', V), T('Sans doute morte en {a}', V)) : selon(P, T('Sans doute mort entre {a} et {b}', V), T('Sans doute morte entre {a} et {b}', V)),
                    (sur ? T('En vie en {a} ({x}), « feu » en {b} ({y}).', V) : T('En vie en {a} ({x}). En {b} ({y}), quelqu’un d’autre consent à sa place.', V)) + ' ' + (ec > 1 ? T('{n} ans à fouiller, au lieu de toute une vie.', V) : ec ? T('Un an à fouiller, au lieu de toute une vie.') : T('Quelques mois à fouiller, au lieu de toute une vie.')),
                    {preuve: `${a} : ${d.t} · ${b} : ${g.t}`, actions: [
                        ...(su ? [] : [{a: 'evt', qui: 'moi', tag: 'DEAT', date: K.dateEntre(a, b), p: T('D’après deux actes : {x} ({a}), {y} ({b}).', V)}]), {a: 'regarde', acte: 'death', y1: a, y2: b, lieu},
                        ...(su ? [] : [{a: 'piste', t: T('Le décès de {nom}, entre {a} et {b}', V), p: ici ? T('Les tables, puis les registres des décès de {lieu}, de {a} à {b}.', {...V, lieu: ici}) : T('Les tables, puis les registres des décès, de {a} à {b}.', V)}]),
                        {a: 'fermer', t: T('Le décès de {nom} avant {a}, ou après {b}', V), p: T('En vie en {a}, déjà mort en {b}.', V), sauf: T('Sauf si un des deux actes parle de quelqu’un d’autre.')}, {a: 'lire', cle: 'encadrer', t: T('L’encadrer encore avec les tables du bureau'), v: {de: a, a: b}}]}));
                phrase = sur ? selon(P, T('{nom} est mort entre {a} ({x}, il est en vie) et {b} ({y}, il est dit « feu »).', V), T('{nom} est morte entre {a} ({x}, elle est en vie) et {b} ({y}, elle est dite « feue »).', V)) : T('{nom} meurt sans doute entre {a} ({x}) et {b} ({y}).', V);
            } else if (d) {
                const V = {a: String(d.y), x: d.t, nom};
                l.push(C('voir', 'mort', T('En vie en {a}', V), T('Aucun acte n’annonce le décès de {nom} : son décès est à chercher après.', V), {preuve: `${d.y} : ${d.t}`, actions: [
                    ...(su ? [] : [{a: 'evt', qui: 'moi', tag: 'DEAT', date: K.dateApres(d.y), p: T('En vie en {a} ({x}).', V)}, {a: 'piste', t: T('Le décès de {nom}, après {a}', V), p: T('Lis les actes plus récents de ses enfants, puis les décès à partir de {a}.', V)}]), {a: 'regarde', acte: 'death', y1: d.y, y2: d.y + 30, lieu},
                    {a: 'fermer', t: T('Le décès de {nom} avant {a}', V), p: T('En vie en {a} ({x}).', V)}]}));
                phrase = T('{nom} est encore en vie en {a} ({x}).', V);
            } else if (f || doute) {
                const g = f || doute, V = {b: String(g.y), y: g.t, nom};
                l.push(C(f ? 'voir' : 'prob', 'mort', f ? selon(P, T('Mort avant {b}', V), T('Morte avant {b}', V)) : selon(P, T('Sans doute mort avant {b}', V), T('Sans doute morte avant {b}', V)), T('Il manque un acte où {nom} est en vie pour encadrer.', V), {preuve: `${g.y} : ${g.t}`, actions: [
                    ...(su ? [] : [{a: 'evt', qui: 'moi', tag: 'DEAT', date: K.dateAvant(g.y), p: f ? T('Dit « feu » en {b} ({y}).', V) : T('Quelqu’un d’autre consent à sa place en {b} ({y}).', V)}]), {a: 'piste', t: T('Un acte où {nom} vit encore', V), p: T('Les mariages et les baptêmes de la famille avant {b}.', V)}, {a: 'regarde', acte: 'death', y1: Math.max(1500, g.y - 30), y2: g.y, lieu}]}));
                phrase = f ? selon(P, T('{nom} est mort avant {b} ({y}, il est dit « feu »).', V), T('{nom} est morte avant {b} ({y}, elle est dite « feue »).', V)) : T('{nom} est sans doute mort avant {b} ({y}).', V);
            } else l.push(C('voir', 'mort', T('Rien à encadrer'), tous.some(a => a.e) ? T('Aucun acte ne dit si {nom} vit encore. Cherche les mariages de ses autres enfants.', {nom}) : T('Dis, pour chaque acte, ce qu’il écrit sur {nom}.', {nom}), {actions: [{a: 'piste', t: T('Les mariages des autres enfants de {nom}', {nom}), p: T('Chacun dit si le père et la mère sont en vie.')}]}));
            // 2. sa fiche dit déjà une date
            if (su && !faux && (d || f)) {
                const V = {y: dit(su), a: String(d?.y || ''), b: String(f?.y || ''), nom};
                if (d && avant(su, d.d)) l.push(C('att', 'fiche', T('Décès noté sur sa fiche : {y}', V), T('Mais un acte le dit encore en vie en {a}. L’un des deux se trompe, ou parle de quelqu’un d’autre.', V), {actions: [{a: 'question', t: T('Deux dates pour la mort de {nom}', V), p: T('La fiche : {y}. Un acte : en vie en {a}.', V)}]}));
                else if (f && avant(f.d, su)) l.push(C('att', 'fiche', T('Décès noté sur sa fiche : {y}', V), T('Mais un acte le dit déjà « feu » en {b}. L’un des deux se trompe, ou parle de quelqu’un d’autre.', V), {actions: [{a: 'question', t: T('Deux dates pour la mort de {nom}', V), p: T('La fiche : {y}. Un acte : « feu » en {b}.', V)}]}));
                else l.push(C('sur', 'fiche', T('Ça va avec la date de sa fiche'), T('Le décès noté ({y}) tient avec tous ces actes.', V)));
            }
            // 3. qui consent, et pourquoi
            for (const a of tous.filter(x => x.y && x.l.quoi === 'mariage' && (x.l.cons || x.l.age !== ''))) {
                const c = a.l.cons, q = loi(a.d, a.l.sexe, R), age = Number(a.l.age) || 0, seuil = q?.n || 0, V = {y: String(a.y), x: a.t, n: seuil, age}, libre = age && seuil && age >= seuil, id = `cons-${a.id}`, vit = a.vit && a.par !== 'cons', mort = a.mort;
                const add = (deg, titre, ph, act) => l.push(C(deg, id, titre, ph, {preuve: `${a.y} : ${a.t}`, ...(act ? {actions: act} : {})}));
                if (libre) l.push(C(R.ages_sur === 'souvent' ? 'prob' : 'sur', `age-${a.id}`, a.l.sexe === 'fille' ? T('À {n} ans, une fille n’avait plus besoin d’accord', V) : T('À {n} ans, un fils n’avait plus besoin d’accord', V), a.y < 1907 && !(a.y > 1792 && a.y < 1804) ? T('En {y}, il fallait seulement demander conseil à ses parents : l’acte dit alors s’ils vivent.', V) : T('En {y}, l’acte dit souvent quand même si ses parents vivent.', V)));
                if (!c) continue;
                if (c === moi || c === 'deux') { if (mort) add('att', moi === 'pere' ? T('Le père consent, mais il est dit « feu »') : T('La mère consent, mais elle est dite « feue »'), T('Les deux ne vont pas ensemble. Relis l’acte de {y}.', V)); else add('sur', c === 'deux' ? T('Le père et la mère sont en vie en {y}', V) : moi === 'pere' ? T('Le père est vivant en {y}', V) : T('La mère est vivante en {y}', V), c === 'deux' ? T('Ils donnent leur accord : ils étaient en vie ce jour-là.') : T('L’accord est donné ce jour-là, donc en vie.')); }
                else if (c === 'pere') add('sur', T('Le père est vivant en {y}', V), T('Son accord suffisait souvent : ça ne dit rien de la mère.'));
                else if (c === 'mere') { if (vit) add('att', T('C’est la mère qui consent'), T('Mais le père est noté en vie en {y} : absent, ou malade ? Relis l’acte.', V)); else add('sur', T('C’est la mère qui consent'), T('Le père est donc mort, ou ne peut pas répondre. Elle, elle vit en {y}.', V)); }
                else if (libre) continue;
                else if (c === 'gp') { if (vit) add('att', T('C’est un grand-parent qui consent'), T('Mais un parent est noté en vie en {y} : absent, ou malade ? Relis l’acte.', V)); else add('sur', T('C’est un grand-parent qui consent'), T('Le père et la mère sont tous les deux morts avant {y}, ou ne peuvent pas répondre. Et un grand-parent est encore en vie.', V), [{a: 'piste', t: T('Le grand-parent en vie en {y}', V), p: T('Il consent au mariage : {x}.', V)}]); }
                else if (age && age >= (Number(R.age_conseil) || 21)) add('att', T('Le conseil de famille, à cet âge ?'), T('Il ne servait qu’avant {n} ans. Relis l’âge, ou le nom de celui qui consent.', {n: Number(R.age_conseil) || 21}));
                else add(age ? 'sur' : 'prob', T('C’est le conseil de famille qui consent'), T('Plus de parents, plus de grands-parents. Le conseil est à la justice de paix.'), [{a: 'lire', cle: 'conseil', t: T('Lire ce conseil de famille'), v: {}}, {a: 'piste', t: T('Le conseil de famille de {y}', V), p: T('À la justice de paix du canton, avant le mariage. Il nomme six parents ou amis.')}]);
            }
            return {conclusions: l, phrase, note: ''};
        },
        sources: [
            {t: 'Ordonnance de Blois, 1579 : 30 ans pour un fils, 25 ans pour une fille', url: 'https://fr.wikipedia.org/wiki/Majorité_matrimoniale', sur: true}, {t: 'Loi du 20 septembre 1792 : 21 ans pour les deux', url: 'https://fr.wikipedia.org/wiki/Majorité_matrimoniale', sur: true},
            {t: 'Code civil de 1804 : 25 ans pour un fils, 21 ans pour une fille', url: 'https://fr.wikipedia.org/wiki/Majorité_matrimoniale', sur: true}, {t: 'Loi du 21 juin 1907 : 21 ans pour les deux', url: 'https://fr.wikipedia.org/wiki/Majorité_matrimoniale', sur: true},
        ],
        deja: [
            {t: '✍️ Atelier de transcription', p: 'note déjà « mort avant l’acte », pour un acte à la fois : la revue s’en sert', aller: {outil: 'transcription'}}, {t: '⚖️ Ce que la loi disait', p: 'les lois du mariage, année par année', aller: {bloc: 'droit_lois'}},
            {t: '⚖️ Contradictions entre sources', p: 'le bloc d’enquête où la mettre au clair', aller: {module: 'enquetes', onglet: 'enquetes'}}, {t: '🕳 Années blanches', p: 'où cette personne n’a aucun acte', aller: {bloc: 'annees_blanches'}},
        ],
        // les actes des enfants parlent du père et de la mère : la lecture peut se montrer sur les deux fiches (réglage)
        aussi: (v, ctx) => (ctx.R.fiche === 'deux' ? K.arr(ctx.personne?.conjoints).filter(c => c.id && !c.cachee && K.arr(ctx.personne.enfants).some(e => e.mere === c.id || e.pere === c.id)).slice(0, 3) : []),
        reglages: [
            {k: 'croire', t: 'cases', l: 'Quoi croire, pour « en vie »', def: ['present', 'ecrit', 'vivant'], choix: [['present', 'présent ou consentant', '✓ la personne est là · ✗ rare après 25 ans'], ['ecrit', 'consent par écrit', '✓ signé chez le notaire ou à la mairie · ✗ l’accord peut dater d’avant'], ['vivant', 'seulement « dit vivant »', '✓ le plus courant · ✗ c’est l’enfant qui le dit']]},
            {k: 'frise', t: 'choix', l: 'Montrer', def: 'frise', choix: [['frise', 'la frise et la phrase', '✓ on voit les années possibles d’un coup d’œil · ✗ prend de la place'], ['phrase', 'la phrase seule', '✓ tient en une ligne · ✗ les écarts se voient moins']]},
            {k: 'fiche', t: 'choix', l: 'Sur quelle fiche', def: 'une', choix: [['une', 'celle du père, ou de la mère, dont parle la ligne', '✓ chacun garde sa frise · ✗ à refaire pour l’autre'], ['deux', 'celles du père et de la mère', '✓ on la voit des deux côtés · ✗ prend de la place sur les deux']]},
            {k: 'deduire', t: 'case', l: 'Quelqu’un d’autre consent à sa place : décès probable', def: true, aide: '✓ encadre même sans « feu » · ✗ ce parent pouvait être absent ou malade'},
            {k: 'mots_mort', t: 'long', l: 'Les mots qui disent mort', av: true, def: 'feu, feue, défunt, défunte, décédé, décédée, de son vivant, trépassé, trépassée', aide: 'Des virgules entre les mots. Ajoute ceux de ton curé.'},
            {k: 'mots_vie', t: 'long', l: 'Les mots qui disent en vie', av: true, def: 'présent, présente, consentant, consentante, assisté, assistée, du consentement, de l’autorité, ci présent', aide: 'Des virgules entre les mots.'},
            {k: 'marge', t: 'nombre', l: 'Années montrées avant et après les actes', av: true, def: 2, min: 1, max: 20, unite: 'ans'},
            {k: 'ages', t: 'lignes', l: 'Jusqu’à quel âge il faut l’accord des parents', regle: true, max: 12, ajout: '＋ Une époque', cols: [{k: 'de', t: 'date', l: 'À partir de', ph: 'Ex. 21 mars 1804'}, {k: 'fils', t: 'nombre', l: 'Un fils', min: 10, max: 40, unite: 'ans'}, {k: 'fille', t: 'nombre', l: 'Une fille', min: 10, max: 40, unite: 'ans'}],
                def: [{de: '1579', fils: 30, fille: 25}, {de: '20 septembre 1792', fils: 21, fille: 21}, {de: '21 mars 1804', fils: 25, fille: 21}, {de: '21 juin 1907', fils: 21, fille: 21}, {de: '5 juillet 1974', fils: 18, fille: 18}]},
            {k: 'ages_sur', t: 'choix', l: 'Cet âge est', regle: true, def: 'sur', choix: [['sur', 'une loi, partout la même', '✓ la conclusion est sûre · ✗ des curés passaient outre'], ['souvent', 'l’usage, à vérifier', '✓ prudent · ✗ la conclusion reste probable']]},
            {k: 'age_conseil', t: 'nombre', l: 'Le conseil de famille sert avant', regle: true, def: 21, min: 14, max: 30, unite: 'ans'},
        ],
        enplus: [
            {k: 'base', i: '🔎', t: 'Les actes déjà dans ta base', si: (v, ctx) => !!ctx.personne?.id, faire: async (v, ctx, api) => {
                const r = await api.demander('feu_actes', {id: ctx.personne.id}), deja = new Set(K.arr(v.actes).map(a => `${K.an(a.date)}|${a.quoi}|${K.cle(a.nom)}`)), neuf = K.arr(r?.actes).filter(a => !deja.has(`${K.an(a.date)}|${a.quoi}|${K.cle(a.nom)}`));
                return {titre: T('Les actes de ta base qui peuvent parler de {nom}', {nom: ctx.nom}), vide: T('Aucun autre acte : tout est déjà dans la liste.'), lignes: neuf.map(a => ({t: `${a.date} · ${(QUOI[a.quoi] || QUOI.autre)(a.nom)}`, p: a.p || '', person_id: a.person_id || 0, actions: [{a: 'moi', i: '＋', t: T('Ajouter à la liste'), faire: async (v2, c2, api2) => api2.valeurs({actes: [...K.arr(v2.actes), {date: a.date, quoi: a.quoi, nom: a.nom, dit: a.dit || '', sexe: a.sexe || '', age: a.age || ''}]})}]}))};
            }},
            {k: 'conjoint', i: '💍', t: 'La même chose pour son conjoint', si: (v, ctx) => K.arr(ctx.personne?.conjoints).some(c => c.id), faire: async (v, ctx, api) => {
                const l = K.arr(ctx.personne.conjoints).filter(c => c.id), va = c => api.ouvrir('feu', {actes: K.arr(v.actes).map(a => ({...a, dit: '', mots: a.mots}))}, {personne: c.id});
                if (l.length === 1) return void await va(l[0]); return {titre: T('Pour quel conjoint ?'), lignes: l.map(c => ({t: c.n, p: c.union?.date || '', person_id: c.id, actions: [{a: 'moi', i: '🪦', t: T('Encadrer sa mort'), faire: () => va(c)}]}))};
            }},
            {k: 'autour', i: '👴', t: 'Et les parents, les grands-parents ?', si: (v, ctx) => !!ctx.personne?.id, faire: async (v, ctx, api) => {
                const r = await api.demander('feu_autour', {id: ctx.personne.id});
                return {titre: T('Autour de {nom}', {nom: ctx.nom}), vide: T('Aucun parent ni grand-parent dans l’arbre.'), lignes: K.arr(r?.lignes).map(x => ({t: x.nom, p: x.phrase, degre: x.degre, person_id: x.person_id, actions: [{a: 'moi', i: '🪦', t: T('Encadrer sa mort'), faire: () => api.ouvrir('feu', {actes: x.actes || []}, {personne: x.person_id})}]}))};
            }},
        ],
        revue: {t: 'Les morts que tes actes encadrent déjà', aide: 'Les personnes sans date de décès : le dernier acte où elles vivent, le premier où elles sont mortes.'},
        outils: {reconnaitre, cadre, loi, actes}, // pour les essais
    });
})(typeof window !== 'undefined' ? window : globalThis);
