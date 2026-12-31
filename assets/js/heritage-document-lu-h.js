// 📄 « Un document », l'écran « Tout sur… » : sa fiche à gauche, ton document à droite, une ligne par sujet (docs/UI.md).
// Une ligne envoie les mêmes propositions que leurs cartes dans « Vérifier » (mêmes corrections, mêmes règles, mêmes pages) : un seul envoi, et un seul « ↶ Annuler » reprend tout.
'use strict';
(() => {
    const X = window.LCNDA_EXT.documentLu, {UI, M, T, esc, RO, nb, pl, court, toast, D, sx, B, wh, $, F2, lead, titre, ficheDe, dest, val, sujet} = X, fold = s => M().fold(s), majus = t => t && t[0].toUpperCase() + t.slice(1);
    /** qui tu regardes ('lui', 'enf' ou la clé d'une personne de « Qui est qui »), ce que tu as coché ou décoché, les lignes ouvertes */
    let S = {}; const E = () => (S.doc === D.doc ? S : (S = {doc: D.doc, qui: '', coche: {}, ouvert: {}, dit: '', retour: false}));
    const ans = t => [...String(t || '').matchAll(/\b(?:1[0-9]{3}|20[0-9]{2})\b/g)].map(m => m[0]), uniq = L => [...new Map(L.filter(Boolean).map(t => [fold(t), t])).values()], paire = (a, b) => T('{a} : {b}', {a, b});
    const op = (v, t, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(t)}</option>`, champ = (x, k, s = sx(x)) => { const i = x.F.findIndex(F => F.k === k); return i < 0 ? '' : String(val(x, x.F[i], i, s) ?? '').trim(); };
    const TAGU = /^(BIRT|CHR|BAPM|DEAT|BURI|CREM|MARR)$/, TAGF = {naissance: 'BIRT', mort: 'DEAT', mariage: 'MARR'}, PASSUR = /^(probable|hypothese|inconnu)$/, DOUTE = /(?:^|[^\p{L}])(?:probable(?:ment)?|peut-être|sans doute|semble|hypothèse|supposée?|présumée?)(?![\p{L}])/iu;
    const VIDE = /^(?:\p{L}+\s+){0,2}(?:non\s+(?:donnée?s?|trouvée?s?|connue?s?|écrite?s?|indiquée?s?|précisée?s?|dite?s?)|inconnue?s?|jamais|aucune?)(?!\p{L})/iu; // « Noms non donnés », « Jamais écrit » : ce n'est pas une info à mettre sur sa fiche sans l'avoir lue

    /* ═════════ de qui on peut tout voir ═════════ */
    const enfants = () => (D.QQ?.famille || []).filter(p => (p.rel || p.lien?.lien) === 'child' && !p.lien?.de?.length);
    /** « Mère : Anne Durand » : ses parents, son époux ou son épouse, ses frères et sœurs, quand le document le dit lui-même */
    const proches = () => (D.QQ?.famille || []).filter(p => /^(parent|spouse|sibling)$/.test(p.lien?.lien || '') && !p.lien.de?.length);
    /** les dates et les actes de chacun : la personne de « Qui est qui » → ses propositions */
    let IX = {}; const parPers = () => { if (IX.all === D.all && IX.qq === D.QQ) return IX.m; const m = new Map(); for (const x of D.all) if (!x.fant && !x.dans && /^(date|acte)$/.test(x.s)) { const q = sujet(x), p = !q.lead && !q.pas && q.nom && X.quiPers(q.nom); if (p) m.has(p) ? m.get(p).push(x) : m.set(p, [x]); } IX = {all: D.all, qq: D.QQ, m}; return m; };
    const siennes = p => parPers().get(p.per) || [], deLui = () => D.all.filter(x => !x.fant && !x.dans && /^(fait|date|acte|nom)$/.test(x.s) && !/^(memo|repere)$/.test(dest(x)) && sujet(x).lead);
    const riche = p => !p.mis && !!((p.per.x.faits || []).length || siennes(p).length);
    const listes = () => { const R = D.QQ; return !R ? [] : [[T('Sa famille'), R.famille.filter(p => riche(p) || p.fiche)], [T('Plusieurs façons d’écrire leur nom'), R.reunis.filter(riche)], [T('Les autres personnes citées'), [...R.doutes, ...R.autres].filter(riche).slice(0, 200)]].filter(g => g[1].length); };
    const trouve = cle => { for (const [, L] of listes()) { const p = L.find(p => p.cle === cle); if (p) return p; } return null; };
    X.toutUtile = () => !RO() && !!D.model && (!!lead() && deLui().length + proches().length > 1 || listes().length > 0);
    const ficheLui = () => { const id = Number(D.doc.person_id) || 0; return id && !D.demo ? ficheDe(id) : null; }, prenom = () => ficheLui()?.person?.first || X.couper(lead())[0] || lead();
    /** l'entrée, en haut des chapitres ou au-dessus de la carte */
    X.toutBtn = () => (X.toutUtile() ? `<button type="button" class="dlu-tout" data-f="tout">👤 <span>${esc(lead() ? T('Tout sur {n}', {n: court(prenom(), 30)}) : T('Tout sur quelqu’un…'))}</span></button>` : '');

    /* ═════════ les lignes ═════════ */
    /** la naissance lue dans un tableau, dans la chronologie et dans l'acte : une seule ligne, avec ses trois pages */
    function sujets(L) {
        const G = new Map(), met = (k, x) => (G.has(k) ? G.get(k).push(x) : G.set(k, [x]));
        for (const x of L) { const t = String(X.typeChoisi(x, sx(x), dest(x))?.gedcom_tag || '').toUpperCase(); met(x.s === 'nom' ? 'noms' : TAGU.test(t) ? t + (ans(champ(x, 'date'))[0] || '') : 'x ' + x.key, x); }
        for (const k of [...G.keys()]) if (TAGU.test(k)) { const d = [...G.keys()].filter(z => z !== k && z.startsWith(k)); if (d.length === 1) { G.get(d[0]).push(...G.get(k)); G.delete(k); } } // « Mariage : Jeanne Lacombe », sans date : c'est celui qui est daté
        const r = x => (x.s === 'fait' ? 0 : x.s === 'acte' ? 1 : 2);
        return [...G].map(([cle, xs]) => { xs.sort((a, b) => r(a) - r(b) || a.no - b.no); const x = xs[0], g = X.grp(dest(x)); return {cle, x, xs, envoi: xs.filter(y => X.grp(dest(y)) === g)}; });
    }
    /** ce que sa fiche dit de ce sujet ('' : rien) */
    const evt = e => [e.date, e.place].filter(Boolean).join(', ');
    function surFiche(l, F) {
        const x = l.x; if (D.demo) { const f = window.LCNDA_DOC_FICHE || {}; return (f[l.f ? '' : x.ty === 'metier' ? 'fait|metier' : l.tag ? x.ty : ''] || (x.s === 'fait' && !l.f && f[fold(x.titre)]) || [''])[0]; }
        if (!F?.person) return ''; if (l.cle === 'noms' || l.ec) return F.names.length > 3 ? pl(F.names.length, 'façon de l’écrire', 'façons de l’écrire') : F.names.join(', ');
        if (!l.f && x.s === 'fait') { const la = X.surSaFiche(x, sx(x), F); if (la) return la.t; }
        const ty = l.f ? l.f.ty : x.ty, g = l.f ? TAGF[ty] || M().TYPES.find(z => z[0] === ty)?.[4] || '' : l.tag;
        if (ty === 'enfant') return F.kids.map(k => k.first).join(', '); if (ty === 'pere' || ty === 'mere') return F.parents.map(k => k.name).join(', ');
        if (g === 'OCCU') return uniq([F.person.occupation, ...F.events.filter(e => e.tag === 'OCCU').map(e => e.text || e.title)]).join(', ');
        const w = x.s === 'fait' || l.f ? fold(l.nom) : '', G = g && g !== 'EVEN' && g !== 'FACT' ? F.events.filter(e => String(e.tag || '').toUpperCase() === g) : F.events, bon = w ? G.filter(e => fold(e.title || '') === w || G === F.events && fold(e.label || '') === w) : [], L = TAGU.test(g) || bon.length ? (bon.length && !TAGU.test(g) ? bon : G) : G === F.events ? [] : G.filter(e => !e.title || fold(e.title) === fold(e.label || '')); // « Arrivée », « Domicile » : chacun montre le sien
        return uniq(L.map(e => (TAGU.test(g) ? evt(e) || e.text || '✓' : [evt(e), court(e.text || e.title || '', 90)].filter(Boolean).join(' : ')))).slice(0, 4).join(' ; ');
    }
    const TEXTE = {pareil: () => T('Pareil : la source'), neuf: () => T('Nouveau'), detail: () => T('Complète : le détail'), autre: e => (e.lieu ? T('Même date, autre lieu') : T('Sa fiche dit autre chose'))};
    const surSa = (tag, F) => F?.events.find(e => String(e.tag || '').toUpperCase() === tag);
    /** « Complète : la date, le lieu » */
    const manque = (tag, F) => { const e = surSa(tag, F), L = [!e?.date && T('la date'), !e?.place && T('le lieu')].filter(Boolean); return e && L.length ? T('Complète : {l}', {l: L.join(', ')}) : TEXTE.detail(); };
    /** même événement, déjà sur sa fiche : seulement la source, sauf si une phrase dit quelque chose de plus et que sa fiche n'a encore aucun détail */
    const pareil = (tag, F, plus) => (plus && tag && F && !surSa(tag, F)?.text ? {k: 'complete', t: TEXTE.detail()} : {k: 'pareil', t: TEXTE.pareil()});
    /** ce que l'app ferait de cette ligne → {k: pris|non|enq|pareil|complete|autre|neuf|attend, t} */
    function etatItem(l, F) {
        const {x, xs, envoi} = l, s = sx(x), k = dest(x, s); if (envoi.every(y => sx(y).s === 'pris')) return {k: 'pris', t: s.label || ''}; if (xs.every(y => sx(y).s === 'non')) return {k: 'non', t: T('Laissé de côté')};
        if (X.grp(k) !== 'Sa fiche') return {k: 'enq', t: k === 'hypo' ? T('Hypothèse de l’enquête') : k === 'question' ? T('Question de l’enquête') : majus(X.ouDit(x).replace(/^\S+ /, ''))};
        if (l.cle === 'noms') { const la = new Set((F?.names || []).concat(F?.person?.name || [], F?.person?.last || []).map(n => n.toLowerCase())), n = l.noms.filter(g => !la.has([g.first, g.last].filter(Boolean).join(' ').toLowerCase())).length; return n ? {k: 'neuf', t: n < l.noms.length ? T('Ajoute {n}', {n: pl(n, 'façon de l’écrire', 'façons de l’écrire')}) : TEXTE.neuf(), p: l.homo ? T('Sans celles de l’homonyme') : ''} : {k: 'pareil', t: TEXTE.pareil()}; }
        if (x.ty === 'metier' && x.s === 'fait') { const la = new Set((surFiche(l, F) || '').split(', ').flatMap(w => M().metiers(w)).map(g => fold(g.v))), L = (x.liste || M().metiers(champ(x, 'valeur'))).filter((g, i) => !(s.lno || []).includes(i)), n = L.filter(g => !la.has(fold(g.v))).length; return !n && L.length ? {k: 'pareil', t: TEXTE.pareil()} : {k: 'neuf', t: la.size ? T('Ajoute {n}', {n: pl(n, 'profession')}) : TEXTE.neuf()}; }
        const r = X.deja2(x); if (r?.k === 'autre') return {...r, t: TEXTE.autre(r), dit: r.t, c: s.choix || ''}; if (r?.k === 'complete') return {k: 'complete', t: manque(l.tag, F)};
        return r?.k === 'pareil' ? pareil(l.tag, D.demo ? null : F, envoi.some(y => X.enPlus(y, sx(y)))) : {k: 'neuf', t: TEXTE.neuf()};
    }
    /** l'ordre d'une vie ; ce qui n'y a pas sa place garde l'ordre des pages */
    const RT = {naissance: 10, pere: 20, mere: 21, mariage: 30, enfant: 40, metier: 50, ecole: 49, domicile: 60, recensement: 61, armee: 70, mort: 200, note: 230}, RN = [[/^(prenoms?)$/, 1], [/^(nom|nom de famille|patronyme|sexe|surnom)$/, 2], [/^(parents?|pere|mere|ses parents|pere ou mere)$/, 20], [/^(epoux|epouse|conjointe?|femme|mari|epoux ou epouse)$/, 31], [/^(freres?|soeurs?|frere ou soeur|freres et soeurs)$/, 45], [/^(enfants?|ses enfants)$/, 40]];
    const rang = l => (l.cle === 'noms' || l.ec ? 220 : (l.f || l.x.s === 'fait' || l.tag ? RT[l.f ? l.f.ty : l.x.ty] : 0) || RN.find(r => r[0].test(fold(l.nom)))?.[1] || 100);
    /** ce que le document donne pour sûr. Une phrase du texte (ni un tableau, ni une liste, ni un acte) est à lire avant, sauf quand elle ne donne que la date de sa naissance, de son mariage ou de sa mort */
    const enPhrase = l => l.xs.every(y => y.s === 'date' && /^(p|q)$/.test(B(y.ou[0]?.b)?.t || '')) && !(TAGU.test(l.tag) && M().dates(l.x.titre).length === 1);
    const sure = l => l.e.k !== 'attend' && !(l.e.k === 'autre' && !l.e.lieu) && !VIDE.test(l.doc) && (l.deg === 'etabli' || !PASSUR.test(l.deg) && l.e.k !== 'enq' && !enPhrase(l));
    /** 0 sûr · 1 à lire avant d'ajouter · 2 déjà ajouté · 3 laissé de côté */
    const partie = l => (l.e.k === 'pris' ? 2 : l.e.k === 'non' ? 3 : sure(l) ? 0 : 1);
    function trier(L) { const par = X.O.rangs === 'page'; return L.map((l, i) => ({l, i, g: l.g = partie(l), r: par ? l.u || 0 : rang(l)})).sort((a, b) => a.g - b.g || (par ? 0 : (b.l.e.k === 'pareil') - (a.l.e.k === 'pareil')) || a.r - b.r || a.i - b.i).map(z => z.l); }
    const pagesDe = xs => [...new Set(xs.map(y => y.u).filter(Boolean))].sort((a, b) => a - b), preuves = xs => uniq(xs.flatMap(y => champ(y, 'preuve').split(/\s*[;,]\s*/))).join(', '), net = t => String(t || '').replace(/ (?=[:;!?»])/g, ' ').replace(/« /g, '« '); // jamais « : » seul au début d'une ligne
    /** les lignes de propositions (faits, dates, actes, noms écrits) : ce que dit le document, où, avec quelle preuve */
    function habiller(l, F) {
        const {x, xs} = l, s = sx(x), ty = M().TYPES.find(z => z[0] === x.ty), choisi = X.typeChoisi(x, s, dest(x)); l.tag = String(choisi?.gedcom_tag || '').toUpperCase();
        if (l.cle === 'noms') { l.nom = T('Façons d’écrire son nom'); l.noms = [...new Map(l.envoi.flatMap(y => X.graphies(y, sx(y))).map(g => [`${g.first}|${g.last}`.toLowerCase(), g])).values()]; l.homo = D.all.some(y => y.s === 'nom' && sujet(y).pas); const N = l.noms.map(g => [g.first, g.last].filter(Boolean).join(' ')); l.doc = N.length > 6 ? T('{n}, de « {a} » à « {b} »', {n: pl(N.length, 'façon de l’écrire', 'façons de l’écrire'), a: N[0], b: N.at(-1)}) : N.join(', '); }
        else if (x.s === 'fait') { l.nom = x.titre; l.doc = x.liste ? x.liste.map((g, i) => s.lv?.[i] ?? g.v).filter((_, i) => !(s.lno || []).includes(i)).join(', ') : champ(x, 'valeur'); l.com = champ(x, 'com'); }
        else { // l'acte où il est témoin, parrain ou oncle n'est ni sa naissance ni son mariage
            const d = champ(x, 'date'), age = x.ty === 'age', t = age ? champ(x, 'age') : titre(x, s), autrui = TAGU.test(ty?.[4] || '') && !TAGU.test(l.tag); l.nom = Number(s.type) && choisi ? T(choisi.label) : age ? T('Âge déclaré') : ty && !autrui ? T(ty[2]) : x.s === 'acte' ? T('Un acte') : T('Événement'); l.doc = d && !fold(t).includes(fold(d)) ? paire(d, t) : t;
        }
        l.deg = xs.find(y => y.deg)?.deg || (DOUTE.test(`${l.doc} ${l.nom}`) ? 'probable' : ''); l.dit = xs.some(y => y.deg); l.pages = pagesDe(xs); l.u = l.pages[0]; l.preuve = preuves(xs); l.fiche = surFiche(l, F); l.e = etatItem(l, F); return l;
    }
    const ficheP = x => { const s = sx(x), k = dest(x, s), c = X.ficheIci(x, s, k) || X.quiFiche(x) || (s.s === 'pris' && s.rid ? {id: s.rid} : s.s === 'pris' && s.pid && k !== 'lien' ? {id: s.pid} : null); return Number(c?.id) > 0 ? c : null; };
    /** une personne : ses faits un par un, ses autres noms, puis les dates et les actes qui parlent d'elle ; le même événement dit deux fois ne fait qu'une ligne */
    function lignesPers(p) {
        const x = p.per.x, s = sx(x), k = dest(x, s), C = X.cles(x), c = ficheP(x), F = c && !D.demo ? ficheDe(c.id) : null, note0 = k === 'dossier' && s.fiche === 'nom', pris = s.s === 'pris', tard = X.quiEtat(p).k === '', Q = {k: 'attend', t: T('Dis d’abord où va cette personne')};
        const L = (x.faits || []).map((f, i) => {
            const cf = C[i], z = s.fa?.[cf] || {}, l = {cle: 'f ' + cf, x, xs: [x], envoi: [], f, c: cf, tag: TAGF[f.ty] || '', nom: X.nomFait(f), doc: [z.v ?? f.v, z.l ?? f.lieu?.v].filter(Boolean).join(', '), deg: f.deg || x.deg || '', dit: !!(f.deg || x.deg), a: f.a || f.lieu?.a}; l.pages = [l.a && B(l.a.b)?.u || x.u]; l.u = l.pages[0]; l.preuve = champ(x, 'preuve'); l.fiche = f.ty === 'note' ? '' : surFiche(l, F);
            const note = f.ty === 'note' || note0, e = note ? null : X.etatFait(x, s, f, z, k), q = note ? null : X.quelquun(x, s, f, z, k); l.qui = q;
            l.e = pris && !z.no ? {k: 'pris', t: s.label || ''} : tard ? Q : q && q.v === '' ? {k: 'attend', t: T('Est-ce l’une de ces fiches ?')} : note ? {k: 'neuf', t: x.lien ? T('Une note sur sa fiche') : T('Note de son dossier')} : e?.k === 'pareil' ? {k: 'pareil', t: TEXTE.pareil()} : e?.k === 'complete' ? {k: 'complete', t: manque(l.tag, F)} : e?.k === 'autre' ? {...e, t: TEXTE.autre(e), dit: e.t, c: z.c || ''} : {k: 'neuf', t: TEXTE.neuf()};
            return l;
        });
        const D1 = sujets(siennes(p)).map(l => habiller(l, F)).filter(d => {
            const y = ans(champ(d.x, 'date')), f = TAGU.test(d.tag) && !enPhrase(d) && L.find(l => { const a = l.tag === d.tag && ans(l.doc); return a && (a.length && y.length ? y.some(z => a.includes(z)) : d.tag !== 'MARR'); }); if (!f) return true;
            f.xs.push(...d.xs); f.envoi.push(...d.envoi); f.pages = pagesDe([...f.pages.map(u => ({u})), ...d.xs]); f.u = f.pages[0]; f.preuve = uniq(`${f.preuve}, ${d.preuve}`.split(', ')).join(', '); if (f.e.k === 'pris' && !d.envoi.every(y => sx(y).s === 'pris')) f.e = {k: 'pareil', t: TEXTE.pareil()}; return false;
        });
        if (x.ecrits?.length && !note0) { const la = new Set((F?.names || []).concat(F?.person?.name || []).map(fold)), reste = x.ecrits.filter(e => !la.has(fold(e.nom))), l = {cle: 'ecrits', x, xs: [x], envoi: [], ec: 1, tag: '', nom: T('Façons d’écrire son nom'), doc: x.ecrits.map(e => e.nom).join(', '), deg: '', u: x.u, pages: [x.u], preuve: ''}; l.fiche = surFiche(l, F); l.e = pris && !(s.ec || []).length ? {k: 'pris', t: s.label || ''} : tard ? Q : reste.length ? {k: 'neuf', t: TEXTE.neuf()} : {k: 'pareil', t: TEXTE.pareil()}; L.push(l); }
        if (tard) D1.forEach(l => { if (!/^(pris|non)$/.test(l.e.k)) l.e = Q; }); if (s.s === 'non') for (const l of [...L, ...D1]) if (l.e.k !== 'pris') l.e = {k: 'non', t: T('Laissé de côté'), clos: 1}; /* « Ne pas garder » : rien d'elle n'est proposé, jusqu'à ce que tu choisisses où elle va */ return [...L, ...D1];
    }
    /** un enfant par ligne : tous ses faits d'un coup, avec les actes qui les disent ; son nom ouvre son propre tableau */
    function ligneEnfant(p) {
        const x = p.per.x, s = sx(x), L = lignesPers(p).filter(l => l.f && !s.fa?.[l.c]?.no), c = ficheP(x), F = c && !D.demo ? ficheDe(c.id) : null, xs = [x, ...L.flatMap(l => l.xs.filter(y => y !== x))], att = L.find(l => l.e.k === 'attend'), neufs = L.filter(l => !/^(pareil|pris)$/.test(l.e.k) && l.f.ty !== 'note').map(l => l.nom), ko = L.find(l => l.e.k === 'autre' && !l.e.lieu);
        const l = {cle: 'e ' + p.cle, p, x, xs, envoi: xs.filter(y => sx(y).s !== 'non'), tag: '', nom: titre(x, s), deg: x.deg || '', dit: !!x.deg, preuve: preuves(xs), pages: pagesDe([{u: x.u}, ...L.flatMap(l => l.pages.map(u => ({u})))])}; l.u = x.u;
        l.doc = L.filter(l => l.doc).map(l => paire(l.nom, l.doc)).join(' ; '); l.fiche = F?.person ? uniq(F.events.filter(e => e.scope !== 'family' || e.tag === 'MARR').slice(0, 6).map(e => paire(T(e.label), evt(e) || court(e.text || e.title || '', 60)))).join(' ; ') || c.name : c?.name || '';
        l.e = l.envoi.length && l.envoi.every(y => sx(y).s === 'pris') ? {k: 'pris', t: s.label || ''} : s.s === 'non' ? {k: 'non', t: T('Laissé de côté')} : att ? {k: 'attend', t: att.qui?.v === '' ? T('« {n} » : dis si c’est une fiche que tu as déjà.', {n: att.qui.nom}) : att.e.t} : ko ? {k: 'attend', t: T('Sa fiche dit autre chose')} : {k: neufs.length || !c ? 'neuf' : 'pareil', t: [!c && T('Nouvelle fiche'), ...uniq(neufs)].filter(Boolean).join(', ') || TEXTE.pareil()}; l.g = partie(l); return l;
    }
    /** « Mère · Anne Durand, couturière » : sa fiche, reliée à la personne du document, avec ce que la ligne dit d'elle */
    function ligneProche(p, F) {
        const l = ligneEnfant(p), r = p.lien.lien, x = p.per.x, sx1 = x.sexe || '', n = titre(x, sx(x)), c = ficheP(x), pr = p => (p.gender === 'female' ? 'F' : p.gender === 'male' ? 'M' : ''); l.cle = 'p ' + p.cle; l.lie = n;
        l.nom = r === 'parent' ? (sx1 === 'M' ? T('Père') : sx1 === 'F' ? T('Mère') : T('Père ou mère')) : r === 'spouse' ? (sx1 === 'M' ? T('Époux') : sx1 === 'F' ? T('Épouse') : T('Époux ou épouse')) : sx1 === 'M' ? T('Frère') : sx1 === 'F' ? T('Sœur') : T('Frère ou sœur');
        const la = F ? (r === 'parent' ? F.parents : r === 'spouse' ? F.spouses : F.siblings) || [] : [], memes = la.filter(q => !sx1 || !pr(q) || pr(q) === sx1); if (c) l.fiche = [c.name, l.fiche !== c.name && l.fiche].filter(Boolean).join(' ; '); else if (memes.length) { l.fiche = memes.map(q => q.name).join(', '); if (!fermee(l) && l.e.k === 'neuf' && (r !== 'parent' || sx1 || la.length > 1) && r !== 'sibling') { l.e = {k: 'attend', t: T('Sa fiche dit autre chose')}; l.g = partie(l); } } // sa fiche a déjà une mère : à toi de dire si c'est elle
        return l;
    }
    /** qui est affiché, et ses lignes */
    function vue() {
        const e = E(), moi = !!lead() && deLui().length > 0, enf = enfants(), H = listes(), P = (e.qui && !/^(lui|enf)$/.test(e.qui) ? trouve(e.qui) : null) || (!moi && !enf.length ? H[0]?.[1][0] : null) || null, qui = P ? P.cle : e.qui === 'enf' && enf.length ? 'enf' : moi ? 'lui' : 'enf', id = Number(D.doc.person_id) || 0;
        const c = P ? ficheP(P.per.x) : id && !D.demo ? {id, name: D.doc.person?.name || lead()} : null, F = c && !D.demo ? ficheDe(c.id) : null;
        const L = qui === 'enf' ? enf.map(ligneEnfant) : P ? trier(lignesPers(P)) : (S0 => trier([...S0, ...proches().filter(p => p.lien.lien !== 'spouse' || !S0.some(l => l.tag === 'MARR' && l.xs.some(y => fold(`${y.titre} ${y.F.map(f => f.v || '').join(' ')}`).includes(fold(p.tete.l || p.tete.nom))))).map(p => ligneProche(p, F))]))(sujets(deLui()).map(l => habiller(l, F))); return {qui, P, c, F, L, moi, enf, H};
    }
    const cleC = (v, l) => v.qui + ' ' + l.cle;
    /** cochée au départ ? Ce que le document donne pour sûr, et rien de ce qui attend ta réponse */
    const auto = l => X.O.coche !== 'aucune' && (sure(l) || X.O.coche === 'probable' && l.deg === 'probable' && l.dit && l.e.k !== 'autre');
    const fermee = l => /^(pris|attend)$/.test(l.e.k) || !!l.e.clos, cochee = (v, l) => !fermee(l) && (E().coche[cleC(v, l)] ?? (l.e.k !== 'non' && auto(l)));
    const montrees = v => (X.O.pareils === 'non' ? v.L.filter(l => l.e.k !== 'pareil') : v.L), libres = L => L.filter(l => !fermee(l) && l.e.k !== 'non');

    /* ═════════ l'écran ═════════ */
    const DEG = d => (d ? `<span class="dlu-deg ${d}">${esc(T(X.DEG[d]))}</span>` : '');
    const conflit = l => `<select data-tx="${esc(l.cle)}" aria-label="${esc(l.e.t)}">${X.versions({...l.e, d: l.e.d || court(l.doc, 60)}).map(([v, t]) => op(v, t, X.version(l.e, l.e.c) === v)).join('')}</select>`;
    /** quelqu'un que la ligne nomme : une fiche que tu as déjà, une nouvelle, ou juste son nom */
    function avec(v, l) {
        if (l.e.k === 'pris' || D.demo && !l.f) return ''; const q = l.qui; if (q) return `<label class="dlu-l1"><span>${esc(l.f.ty === 'mariage' ? T('Avec') : T('Sa fiche'))}</span><select data-tp="${esc(l.c)}">${q.v === '' ? op('', T('Est-ce l’une de ces fiches ?'), true) : ''}${q.v === 'choisie' ? op('choisie', '👤 ' + (sx(l.x).fa?.[l.c]?.pp?.name || q.nom), true) : ''}${[...q.deja, ...q.L.slice(0, 10)].map(z => op(String(z.id), `👤 ${z.name}${z.years ? ` (${z.years})` : ''}`, String(z.id) === q.v)).join('')}${op('neuf', '＋ ' + T('Nouvelle fiche : {n}', {n: q.nom}), q.v === 'neuf')}${op('nom', T('Juste noter son nom'), q.v === 'nom')}${D.demo ? '' : op('autre', T('Choisir une fiche…'))}</select></label>`;
        return l.f || l.tag !== 'MARR' || !/^(neuf|complete)$/.test(l.e.k) ? '' : `<label class="dlu-l1"><span>${esc(T('Avec'))}</span><select data-tw="${esc(l.cle)}">${X.avecOps(l.x, sx(l.x), v.c || X.cible(l.x, sx(l.x)))}</select></label>`;
    }
    function detail(l) {
        const vus = new Set(), L = l.xs.flatMap(x => (x.s !== 'gens' ? [[x, x.ou[0]]] : l.f ? [[x, l.a || x.ou[0]]] : [[x, x.ou[0]], ...(l.p ? (x.faits || []).filter(f => f.a).map(f => [x, f.a]) : [])]));
        return L.filter(([, a]) => a && !vus.has(a.b) && vus.add(a.b)).slice(0, 60).map(([x, a]) => `<div class="dlu-td">${X.citation(x, a)}<button type="button" class="button secondary small" data-tv="${esc(x.key)}">${esc(T('Ouvrir sa carte'))}</button></div>`).join('');
    }
    /** le nom d’une ligne : un mot de l’app (« Naissance », « Métier ») se dit dans la langue de l’écran ; le nom de quelqu’un reste écrit comme il est */
    const mot = l => (l.p ? l.nom : window.LCNDA_I18N?.translateText?.(l.nom) ?? l.nom);
    function rangee(v, l) {
        const e = l.e, k = cleC(v, l), on = cochee(v, l), ouv = !!E().ouvert[k], dl = t => ` data-l="${esc(t)}"`, cls = {pareil: 'egal', pris: 'fait', non: 'egal'}[e.k] || '';
        const pages = `<button type="button" class="dlu-p" data-tk="${esc(k)}" aria-expanded="${ouv}">${esc(l.pages.length > 3 ? `${wh(l.pages[0])} ${T('et {n} autres', {n: nb(l.pages.length - 1)})}` : l.pages.map((u, i) => (i ? X.pageTxt(u) : wh(u))).join(', '))}</button>${l.preuve ? `<small>${esc(net(court(l.preuve, 90)))}</small>` : ''}`;
        const fait = e.k === 'pris' ? `<span class="dlu-pris">✓ ${esc(T('Ajouté'))}</span>` : e.k === 'autre' ? `<b>${esc(e.t)}</b>${conflit(l)}` : e.k === 'attend' && l.p ? `${esc(e.t)} <button type="button" class="dlu-p" data-tq="${esc(l.p.cle)}">${esc(T('Répondre'))}</button>` : `${esc(e.t)}${e.p ? `<small>${esc(e.p)}</small>` : ''}`;
        return `<tr${cls ? ` class="${cls}"` : ''}><td class="c">${fermee(l) ? '' : `<input type="checkbox" data-tn="${esc(k)}" aria-label="${esc(mot(l))} : ${esc(court(l.doc, 80))}"${on ? ' checked' : ''}>`}</td><th scope="row">${l.p && !l.lie ? `<button type="button" class="dlu-p" data-tq="${esc(l.p.cle)}">${esc(l.nom)}</button>` : esc(net(majus(mot(l))))}</th><td${dl(T('Sur sa fiche'))}>${l.fiche ? esc(net(court(l.fiche, 220))) : e.k === 'pris' ? '' : `<span class="r">${esc(T('rien'))}</span>`}</td><td${dl(T('Dans ton document'))}>${l.lie ? `<button type="button" class="dlu-p" data-tq="${esc(l.p.cle)}">${esc(l.lie)}</button>${l.doc ? '<br>' : ''}` : ''}${esc(net(court(l.doc, 260)))}${l.com ? `<small>${esc(net(court(l.com, 170)))}</small>` : ''}${avec(v, l)}</td><td${dl(T('Page et preuve'))}>${pages}</td>${v.sansDeg ? '' : `<td${dl(T('Degré', {ctx: 'archives'}))}>${l.dit ? DEG(l.deg) : ''}</td>`}<td${dl(T('Ce que l’app ferait'))}>${fait}</td></tr>${ouv ? `<tr class="det"><td></td><td colspan="${v.sansDeg ? 5 : 6}">${detail(l)}</td></tr>` : ''}`;
    }
    /** les lignes, en parties quand il y en a plusieurs : ce qui est sûr n'a pas besoin de titre */
    const corps = (v, L) => { const deux = new Set(L.map(l => l.g)).size > 1; let g = -1; return L.map(l => { const h = deux && l.g !== g && l.g ? `<tr class="tit"><th colspan="${v.sansDeg ? 6 : 7}" scope="colgroup">${esc([0, T('À lire avant d’ajouter'), T('Déjà ajouté'), T('Laissé de côté')][l.g])}</th></tr>` : ''; g = l.g; return h + rangee(v, l); }).join(''); };
    let V = null; // ce qui est à l'écran
    function dessine() {
        const el = $('d6'), e = E(); if (!el) return; const v = V = vue(), L = montrees(v), F = v.F, caches = v.L.length - L.length, tous = libres(L), n = L.filter(l => cochee(v, l)).length, il = D.all.filter(x => /^(date|acte)$/.test(x.s) && X.reste(x) && sujet(x).il).length;
        v.sansDeg = v.qui === 'enf' || !v.L.some(l => l.dit); const y = g => (F?.events.find(z => z.tag === g)?.year || ''), dates = [y('BIRT'), y('DEAT')], nom = v.P ? v.c?.name || titre(v.P.per.x, sx(v.P.per.x)) : v.c?.name || D.doc.person?.name || lead() || T('Sa famille'), relie = v.P || D.demo || !lead() || Number(D.doc.person_id);
        const bt = (k, t) => `<button type="button" class="button${v.qui === k ? '' : ' secondary'} small" data-tq="${k}" aria-pressed="${v.qui === k}">${esc(t)}</button>`, tete = [[v.qui === 'enf' ? T('Enfant') : T('Sujet'), 's'], [T('Sur sa fiche'), 'f'], [T('Dans ton document'), 'd'], [T('Page et preuve'), 'p'], ...(v.sansDeg ? [] : [[T('Degré', {ctx: 'archives'}), 'g']]), [T('Ce que l’app ferait'), 'q']], attente = v.c && !D.demo && !F;
        const autres = v.H.map(([t, M1]) => `<optgroup label="${esc(t)}">${M1.map(p => op(p.cle, court(titre(p.per.x, sx(p.per.x)), 50), v.P === p)).join('')}</optgroup>`).join('');
        el.innerHTML = `${relie ? '' : `<div class="dlu-qi">${UI().notice('info', T('Relie d’abord {n} à sa fiche : tu verras ce qu’elle dit déjà.', {n: lead()}))}<button type="button" class="button secondary small" data-pas="1">${esc(T('Choisir la fiche'))}</button></div>`}<p class="dlu-qi">${esc(T('Clique une page pour lire la phrase. Coche ce que tu gardes, et ajoute tout d’un coup.'))}</p>
<div class="dlu-qb dlu-ts"><div class="dlu-th"><b>👤 ${esc(nom)}</b>${dates[0] || dates[1] ? `<small>${esc(dates.map(z => z || '?').join('–'))}</small>` : ''}<span class="dlu-row">${v.moi ? bt('lui', court(prenom(), 24)) : ''}${v.enf.length ? bt('enf', T('Ses enfants ({n})', {n: nb(v.enf.length)})) : ''}${autres ? `<select data-tqs aria-label="${esc(T('Quelqu’un d’autre…'))}">${op('', T('Quelqu’un d’autre…'), !v.P)}${autres}</select>` : ''}</span></div>${v.P ? `<div class="dlu-ou1"><span>${esc(T('Sa fiche'))}</span>${X.quiOuVa(v.P)}</div>` : ''}
${L.length ? `<table class="dlu-tt"><thead><tr><td class="c" data-dit="${esc(tous.length ? T('Tout cocher ou décocher') : '')}">${tous.length ? `<input type="checkbox" data-ta aria-label="${esc(T('Tout cocher ou décocher'))}"${tous.every(l => cochee(v, l)) ? ' checked' : ''}>` : ''}</td>${tete.map(([t, c]) => `<th scope="col" class="${c}">${esc(t)}</th>`).join('')}</tr></thead><tbody>${corps(v, L)}</tbody></table>` : `<p class="pl muted">${esc(T('Rien à ajouter ici.'))}</p>`}${caches ? `<p class="pl muted">${esc(T('Déjà pareil sur sa fiche, caché : {n}.', {n: nb(caches)}))} <button type="button" class="dlu-p" data-to="pareils" data-v="oui">${esc(T('Tout montrer'))}</button></p>` : ''}</div>
<div class="dlu-qf"><button type="button" class="button" data-f="toutajoute"${n && !attente ? '' : ' disabled'}>${esc(attente ? T('Je lis sa fiche…') : n > 1 ? T('✓ Ajouter les {n} lignes cochées', {n: nb(n)}) : n ? T('✓ Ajouter la ligne cochée') : T('Rien n’est coché'))}</button><button type="button" class="button secondary" data-pas="2">${esc(T('Vérifier le reste, passage par passage'))}</button>${e.dit && (e.mis || []).some(k => D.st[k]?.s === 'pris') ? `<span role="status">${esc(e.dit)}</span>` : ''}</div>
${il && v.qui === 'lui' ? `<p class="muted">${esc(T('Dans {n}, ton document ne dit pas de qui il parle : tu les retrouves dans « Vérifier ».', {n: pl(il, 'autre phrase', 'autres phrases')}))}</p>` : ''}
<details class="dlu-adv" data-z="toutr"${e.regl ? ' open' : ''}><summary>⚙️ ${esc(T('Réglages avancés'))}</summary><div class="dlu-f">${sel('coche', T('Cases cochées au départ'), [['etabli', T('Ce que ton document donne pour sûr')], ['probable', T('Ce qui est sûr, et ce qui est « probable »')], ['aucune', T('Aucune')]], T('« Établi », ou sans aucune réserve. Une hypothèse n’est jamais cochée d’avance.'))}${sel('pareils', T('Ce qui est déjà pareil'), [['oui', T('Montré, en gris')], ['non', T('Caché')]], '')}${sel('prob', T('Une info « probable » va'), [['enq', T('Dans l’enquête')], ['fiche', T('Sur sa fiche, avec son degré')]], '')}${sel('rangs', T('Ranger les lignes'), [['sujet', T('Par sujet, dans l’ordre d’une vie')], ['page', T('Dans l’ordre des pages')]], '')}</div></details>`;
    }
    const sel = (k, t, L, aide) => `<label class="d">${esc(t)}<select data-to="${k}">${L.map(([v, w]) => op(v, w, String(X.O[k]) === v)).join('')}</select>${aide ? `<small>${esc(aide)}</small>` : ''}</label>`;
    X.d6 = () => X.sansPerdre($('d6'), dessine);
    /** une fiche ou une comparaison vient d'arriver */
    X.toutArrive = () => { if (D.step === 6 && !D.home) X.d6(); };

    /* ═════════ les gestes ═════════ */
    X.toutSur = cle => { const e = E(); e.qui = cle; e.dit = ''; X.aller(6); };
    /** ce qui part, dans l'ordre : la personne et ses faits d'abord (sa fiche peut naître là), puis les actes et les dates qui disent la même chose */
    async function preparer(v, L) {
        const doc = D.doc, Z = [], P = new Map(), vus = new Set(), met = async (x, s, second) => { if (vus.has(x.key)) return true; vus.add(x.key); if (x.s === 'gens') await X.gensPrets(x, s); const it = await X.itDe(x, s); if (!it || D.doc !== doc) return false; if (second && !it.conflict) it.conflict = 'fiche'; /* la ligne a déjà sa réponse : ce passage n'ajoute que sa source */ Z.push({x, s, it}); return true; };
        for (const l of L) if (l.c !== undefined || l.ec) { const a = P.get(l.x) || P.set(l.x, {c: new Set(), ec: false}).get(l.x); if (l.ec) a.ec = true; else a.c.add(l.c); }
        for (const [x, a] of P) { // ses faits cochés partent ensemble, avec sa carte ; ce qui y était déjà y reste
            const av = sx(x), s = {...av}, fa = {}, la = av.s === 'pris'; for (const c of X.cles(x)) { const z = {...(av.fa?.[c] || {})}; if (a.c.has(c) || la && !z.no) delete z.no; else z.no = 1; if (Object.keys(z).length) fa[c] = z; } s.fa = Object.keys(fa).length ? fa : undefined;
            if (x.ecrits?.length) s.ec = a.ec || la && !(av.ec || []).length ? undefined : x.ecrits.map(e => e.cle); if (la && JSON.stringify([s.fa, s.ec]) === JSON.stringify([av.fa, av.ec])) continue; if (!(await met(x, s))) return null;
        }
        for (const l of L) { let i = 0; for (const x of l.envoi) { const s = {...sx(x)}; if (s.s === 'pris') continue; if (l.e.k === 'autre' && !i && l.c === undefined) s.choix = X.version(l.e, l.e.c); if (!(await met(x, s, l.cle !== 'noms' && x.s !== 'gens' && (i > 0 || l.c !== undefined)))) return null; i++; } }
        return Z;
    }
    Object.assign(F2, {
        tout() { E().retour = false; X.aller(6); },
        toutajoute: X.seul(async () => {
            let v = vue(); const doc = D.doc, pr = v.P ? [v.P] : v.qui === 'enf' ? v.enf : v.L.filter(l => l.lie && cochee(v, l)).map(l => l.p); if (pr.length) { pr.forEach(p => X.quiPrete(p)); v = vue(); }
            const L = montrees(v).filter(l => cochee(v, l)); if (!L.length) return X.d6(); const Z = await preparer(v, L); if (!Z || D.doc !== doc) return; if (!Z.length) return X.d6();
            const r = await X.envoyer(Z); if (D.doc !== doc) return; const ko = new Set((r.refused || []).map(z => z.key)), n = L.filter(l => (l.c !== undefined || l.ec ? !ko.has(l.x.key) : l.envoi.some(x => !ko.has(x.key)))).length, e = E(); L.forEach(l => { delete e.coche[cleC(v, l)]; });
            e.dit = n > 1 ? T('{n} lignes ajoutées, avec leur page.', {n: nb(n)}) : n ? T('Une ligne ajoutée, avec sa page.') : ''; e.mis = Z.map(z => z.x.key); /* repris par ↶ : ce n'est plus dit */ if (n) X.dire(e.dit, r.prev, r.made); if (r.refused?.length) toast(r.refused[0].error, 'error'); X.d6();
        }),
    });
    const bind0 = X.bind; X.bind = root => {
        bind0(root);
        root.addEventListener('click', e => {
            const b = e.target.closest?.('[data-tq],[data-tk],[data-tv],button[data-to]'); if (!b || RO()) return; const d = b.dataset, S1 = E();
            if (d.tq !== undefined) { S1.qui = d.tq; S1.dit = ''; return X.d6(); } if (d.tk !== undefined) { S1.ouvert[d.tk] = !S1.ouvert[d.tk]; return X.d6(); }
            if (d.to) return X.reglage(d.to, d.v); const x = D.by.get(d.tv); if (x) { S1.retour = true; X.allerA(x); }
        });
        root.addEventListener('change', async e => {
            const t = e.target, d = t.dataset || {}, S1 = E(); if (RO() || D.step !== 6) return;
            if (d.tqs !== undefined) { if (t.value) { S1.qui = t.value; S1.dit = ''; X.d6(); } return; }
            if (d.tn !== undefined) { S1.coche[d.tn] = t.checked; S1.dit = ''; return X.d6(); }
            if (d.ta !== undefined) { for (const l of libres(montrees(V))) S1.coche[cleC(V, l)] = t.checked; S1.dit = ''; return X.d6(); }
            if (t.matches('select[data-to]')) return X.reglage(d.to, t.value);
            const cle = d.tx ?? d.tw, l = V?.L.find(l => (cle !== undefined ? l.cle === cle : d.tp !== undefined && l.c === d.tp)); if (!l) return; const x = l.x, s = {...sx(x)};
            if (d.tw !== undefined) { if (t.value === 'autre') { const c = await X.picker({title: T('Avec qui ?')}); if (D.step !== 6) return; if (c?.id) { s.avecP = {id: Number(c.id), name: c.title || c.name || c.label || ''}; s.avec = 'autre'; } } else { s.avec = t.value; s.avecP = undefined; } X.poser(x, s, {}); return X.d6(); }
            if (d.tx !== undefined && l.c === undefined) { s.choix = t.value; X.poser(x, s, {}); S1.coche[cleC(V, l)] = true; return X.d6(); }
            const fa = {...(s.fa || {})}, z = {...(fa[l.c] || {})}; if (d.tx !== undefined) { z.c = t.value; S1.coche[cleC(V, l)] = true; } else if (t.value === 'autre') { const c = await X.picker({title: T('Choisir la fiche')}); if (D.step !== 6) return; if (c?.id) { z.p = 'choisie'; z.pp = {id: Number(c.id), name: c.title || c.name || c.label || ''}; } } else if (t.value) { z.p = t.value; delete z.pp; }
            if (Object.keys(z).length) fa[l.c] = z; else delete fa[l.c]; s.fa = Object.keys(fa).length ? fa : undefined; X.poser(x, s, {}); X.d6();
        });
        root.addEventListener('toggle', e => { if (e.target.dataset?.z === 'toutr') E().regl = e.target.open; }, true);
    };
    /** revenir au tableau, depuis la carte qu'il a ouverte */
    X.retourTout = () => { const el = $('ret'), ver = $('ver'); if (!el) return; const on = X.toutUtile() && (E().retour || ver.classList.contains('un-ch') || ver.classList.contains('sans-ch') || ver.clientWidth < 900); el.hidden = !on; el.innerHTML = on ? (E().retour ? `<button type="button" class="dlu-p" data-f="tout">← ${esc(T('Revenir au tableau « Tout sur… »'))}</button>` : X.toutBtn()) : ''; };
})();
