// 📄 « Un document », l'étape « Qui est qui » : les noms réunis par personne, une seule fois pour tout le document (docs/UI.md).
// Qui va avec qui : app-document-lu-qui.js. Ici : l'écran, tes réponses (choix.qui et choix.mis, gardés avec le document) et ce qu'elles changent dans « Vérifier ».
// Rien n'est écrit dans ta base à cette étape, et deux noms qui se ressemblent ne sont jamais réunis sans toi.
'use strict';
(() => {
    const X = window.LCNDA_EXT.documentLu, {UI, M, T, esc, RO, nb, court, api, D, sx, B, wh, $, F2, lead, titre, couper, candidats, ficheDe} = X, fold = s => M().fold(s), ext = window.LCNDA_EXT;
    const rep = () => X.choix('qui') || {}, misa = () => X.choix('mis') || {}, clone = o => JSON.parse(JSON.stringify(o));
    const nomDe = p => titre(p.per.x, sx(p.per.x)), an = x => { const f = (x.faits || []).find(f => f.ty === 'naissance') || x.F.find(F => /^(ne|nee|naiss)/.test(fold(F.nom || ''))); return Number((String(f?.v || '').match(/\b(?:1[0-9]{3}|20[0-9]{2})\b/) || [0])[0]); };

    /* ═════════ ce que tes réponses changent dans tout le document ═════════ */
    /** la famille de la fiche reliée : ses conjoints, ses enfants, ses parents, ses frères et sœurs */
    const proches = () => { const id = Number(D.doc?.person_id) || 0, F = id && !D.demo ? ficheDe(id) : null; return !F?.person ? [] : [['spouse', F.spouses], ['child', F.kids], ['parent', F.parents], ['sibling', F.siblings]].flatMap(([rel, L]) => (L || []).map(z => ({...z, first: z.first || couper(z.name)[0], last: z.last ?? couper(z.name)[1], rel}))); };
    const cleP = L => L.map(p => p.rel + p.id).join();
    /** la carte d'une personne telle que le document la donne, sans ce que tu as réuni */
    const rendre = x => { if (x.av) { Object.assign(x, x.av); delete x.av; } delete x.dansQui; delete x.aPart; delete x.ecrits; };
    const UNE = /^(naissance|mort|mariage|pere|mere)$/, dans = (a, b) => { const M1 = new Set(fold(b).split(' ')); return fold(a).split(' ').filter(Boolean).every(w => M1.has(w)); }, moins = (a, b) => dans(a.v, b.v) && dans(a.lieu?.v || '', b.lieu?.v || '');
    /** le même fait, écrit deux fois : le plus précis des deux est gardé (« 1843 » et « le 3 avril 1843 ») → 0 non, 1 le premier, 2 le second */
    const meme = (a, b) => (a.ty !== b.ty || a.ty === 'note' && fold(a.nom) !== fold(b.nom) ? 0 : fold(a.v) === fold(b.v) && fold(a.lieu?.v || '') === fold(b.lieu?.v || '') ? 1 : !UNE.test(a.ty) ? 0 : moins(b, a) ? 1 : moins(a, b) ? 2 : 0);
    /** une seule carte pour toutes les façons d'écrire son nom : ses faits, ses passages, ses autres noms */
    function reunir(p) {
        const h = p.x, F = [...(h.faits || [])], C = [...X.cles(h)], ou = [...h.ou], refs = [...(h.refs || [])]; h.av = {faits: h.faits, cfa: h.cfa, ou: h.ou, refs: h.refs, fois: h.fois}; h.ecrits = [];
        for (const n of p.noms) {
            const y = n.x; if (y === h) continue; y.dansQui = h.key; const c = X.cles(y); (y.faits || []).forEach((f, i) => { const k = F.findIndex(g => meme(g, f)); if (k < 0) { F.push(f); C.push(n.cle + ':' + c[i]); return; } const g = F[k], [a, b] = meme(g, f) === 2 ? [f, g] : [g, f]; F[k] = {...a, aussi: [...(a.aussi || []), ...(b.a ? [b.a] : []), ...(b.aussi || [])]}; });
            for (const a of y.ou) if (!ou.some(b => b.b === a.b && b.c === a.c && b.i === a.i)) ou.push(a); for (const r of y.refs || []) if (!refs.includes(r)) refs.push(r); if (!h.ecrits.some(e => fold(e.nom) === fold(n.nom)) && fold(n.nom) !== fold(h.titre)) h.ecrits.push({cle: n.cle, nom: n.nom, first: n.p, last: n.l});
        }
        Object.assign(h, {faits: F.length ? F : undefined, cfa: C, ou: ou.slice(0, 80), refs, fois: p.fois});
    }
    const VRAI = new Map(); let K0 = '';
    /** « Qui est qui » dans un texte lu : celui du document, ou une nouvelle version avant de la suivre ; null : cette étape n'a pas pu se faire, chaque nom garde sa carte */
    X.quiFaire = (model, raw) => {
        const P = proches(), d = D.doc, S = M().signe(model), signe = d.kind === 'moi' ? {moi: S} : {auteurs: [...new Set([...S, d.kind === 'livre' ? d.author : ''])].filter(Boolean)};
        try { return M().personnes({items: raw, memes: raw.memes, pas: raw.pas, B: model.blocks, lui: lead(), ...signe, proches: P, choix: rep(), mis: misa(), apart: X.O.apart !== 'non'}); } catch (e) { console.warn('LCNDA, qui est qui :', e?.stack || e); return null; }
    };
    /** calculer « Qui est qui » et l'appliquer aux propositions (batir et retrier, dans heritage-document-lu.js) */
    X.quiPoser = () => {
        VRAI.clear(); D.QQ = null; const raw = D.raw; if (!raw || RO()) return; for (const x of raw) if (x.s === 'gens') rendre(x);
        K0 = cleP(proches()); const R = X.quiFaire(D.model, raw); if (!R) return; D.QQ = R; for (const p of R.tous) { if (p.noms.length > 1) reunir(p); if (p.mis) for (const n of p.noms) n.x.aPart = 1; }
    };
    /** cette proposition est dans la carte de quelqu'un d'autre, ou mise à part (sauf si tu avais déjà décidé quelque chose pour elle) */
    X.quiCache = x => !!(x.dansQui || x.aPart) && !(D.st[x.key]?.s || D.st[x.key]?.et);
    /** la personne que ce nom désigne, ou null */
    const quiDe = X.quiPers = nom => { if (!D.QQ || !nom) return null; const k = fold(nom); if (!VRAI.has(k)) { const n = M().names(nom).find(n => n.nom); VRAI.set(k, n && D.QQ.de.get(M().cleNom(n)) || D.QQ.de.get(k) || null); } return VRAI.get(k); };
    /** « Jan Mazaud » → « Jean Mazaud », quand le document ou toi avez dit que c'est la même personne */
    X.vrai = nom => { const p = quiDe(nom); return p && p.noms.length > 1 ? p.x.titre : nom; };
    /** sa fiche, choisie ou créée pour l'un de ses noms */
    X.quiFiche = x => { const p = x.s === 'gens' && quiDe(x.titre); if (!p) return null; for (const n of [p.x.titre, ...p.noms.map(n => n.nom)]) { const c = D.quis?.get(fold(n)); if (c?.id) return c; } return null; };
    /** « Nouvelle fiche », « Dossier » : ta réponse vaut pour toutes ses infos ; la fiche naît avec la première que tu prends */
    X.futur = nom => { const p = !D.demo && quiDe(nom); if (!p) return null; const x = p.x, s = sx(x); if (s.s === 'non' || s.fiche !== 'neuve' || !(s.fam || x.lien && s.qui)) return null; const [first, last] = X.nomsDe(x, s); return first || last ? {neuf: true, first, last, outside: !x.lien && s.fam !== 'oui', dossier: !x.lien && s.fam !== 'oui' ? x.key : ''} : null; };
    /** en rouvrant le document : les fiches que tu avais choisies ici */
    X.quiReprendre = () => { for (const p of D.QQ?.tous || []) { const s = sx(p.x); if (s.fiche === 'lien' && s.person?.id && s.s !== 'non' && !D.quis.has(fold(p.x.titre))) D.quis.set(fold(p.x.titre), s.person); } };
    const retrier = () => { X.retrier(); X.liste(D.q); if (!D.by.has(D.sel)) D.sel = D.list[0]?.key || null; };

    /* ═════════ ses autres noms, sur sa carte ═════════ */
    const restes = (x, s) => (x.ecrits || []).filter(e => !(s.ec || []).includes(e.cle));
    X.ecritsHtml = (x, s, k) => (!x.ecrits?.length || !/^(dossier|lien)$/.test(k) || k === 'dossier' && s.fiche === 'nom' ? '' : `<fieldset class="dlu-qui dlu-ec"><legend>${esc(T('Aussi écrit dans ce document'))}</legend><div class="dlu-row">${x.ecrits.map(e => `<label class="dlu-ck"><input type="checkbox" data-ec="${esc(e.cle)}"${(s.ec || []).includes(e.cle) ? '' : ' checked'}> <span>${esc(e.nom)}</span></label>`).join('')}</div><p class="muted">${esc(T('Gardé sur sa fiche, avec ses autres façons d’écrire son nom.'))} <button type="button" class="dlu-p" data-pas="5">${esc(T('Qui est qui'))}</button></p></fieldset>`);
    X.ecritsIt = (x, s) => restes(x, s).map(e => ({dest: 'nom', variant: {first: e.first, last: e.last}}));

    /* ═════════ l'écran ═════════ */
    let S = {}; const etatS = () => (S.doc === D.doc ? S : (S = {doc: D.doc, plus: {}, ouvert: false, cher: ''}));
    X.quiUtile = () => { const R = D.QQ; return !!R && R.famille.length + R.reunis.length + R.doutes.length + R.pas.length > 0; };
    /** après « Le document » : cette étape tant que tu ne l'as pas vue, sinon « Vérifier » */
    X.quiSuite = () => (X.pasOk(5) && !rep().vu && X.quiUtile() ? 5 : 2);
    const fiches = p => { const id0 = Number(D.doc.person_id) || 0, L = [p.fiche, p.peut, ...(D.gens.get(fold(nomDe(p))) instanceof Array ? D.gens.get(fold(nomDe(p))) : [])].filter(c => c && Number(c.id) !== id0); return L.filter((c, i) => L.findIndex(z => Number(z.id) === Number(c.id)) === i); };
    /** où va cette personne : ta réponse, sinon ce que l'app propose (auto) ; '' : une fiche porte déjà ce nom, à toi de dire */
    function etat(p, g) {
        const x = p.per.x, s = sx(x); if (s.s === 'pris') return {k: 'pris'}; if (s.s === 'non') return {k: 'non'}; if (s.fiche === 'lien' && s.person?.id) return {k: 'lien', c: s.person}; const q = X.quiFiche(x); if (q) return {k: 'lien', c: q};
        if (s.fiche === 'nom') return {k: 'nom'}; if (s.fiche === 'neuve') return {k: x.lien || s.fam === 'oui' ? 'neuve' : 'dossier'}; if (p.fiche) return {k: 'lien', c: p.fiche, auto: 1}; if (fiches(p).length) return {k: ''}; return {k: g === 'famille' ? 'neuve' : 'dossier', auto: 1};
    }
    const op = (v, t, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(t)}</option>`, dates = c => (c.years ? ` (${c.years})` : c.year ? ` (${c.year})` : '');
    function ouVa(p, g) {
        const x = p.per.x, e = etat(p, g); if (e.k === 'pris') return `<span class="dlu-pris">✓ ${esc(sx(x).label || T('Déjà dans l’app'))}</span>`; const L = fiches(p), M1 = e.c && !L.some(c => Number(c.id) === Number(e.c.id)) ? [e.c, ...L] : L;
        return `<select data-qs="${esc(p.cle)}" data-qg="${g}" aria-label="${esc(T('Où va {n}', {n: nomDe(p)}))}">${e.k === '' ? op('', T('Est-ce l’une de ces fiches ?'), true) : ''}${M1.slice(0, 12).map(c => op('c' + c.id, `👤 ${c.name}${dates(c)}`, e.k === 'lien' && Number(c.id) === Number(e.c.id))).join('')}${x.lien ? '' : op('dossier', T('Dossier « {n} »', {n: court(X.dosDe(x).map(X.chemin).join(', '), 60)}), e.k === 'dossier')}${op('neuve', '＋ ' + T('Nouvelle fiche'), e.k === 'neuve')}${D.demo ? '' : op('autre', T('Une fiche qui existe déjà…'))}${x.lien ? '' : op('nom', T('Aucune, juste son nom'), e.k === 'nom')}${op('non', T('Ne pas garder'), e.k === 'non')}</select>`;
    }
    /** la même question, au-dessus de son tableau « Tout sur… » */
    const groupe = p => (D.QQ.famille.includes(p) ? 'famille' : 'autres'); X.quiOuVa = p => { chercher([p]); return ouVa(p, groupe(p)); };
    X.quiEtat = p => etat(p, groupe(p));
    /** ce qui est montré devient ta réponse (sa fiche, une nouvelle, le dossier) → false : elle attend encore la tienne */
    X.quiPrete = p => { const s = sx(p.per.x), e = etat(p, groupe(p)); if (e.k === '') return false; if (!s.s && !s.fiche && e.auto) poserFiche(p, groupe(p), e.k, e.c); return true; };
    const page = b => { const u = B(b)?.u; return u ? `<button type="button" class="dlu-p" data-page="${u}">${esc(wh(u))}</button>` : ''; };
    const puce = (p, n, on, seul) => `<button type="button" class="dlu-qn${on ? '' : seul ? ' ote' : ' peut'}" data-qn="${esc(n.cle)}" data-qp="${esc(p.cle)}" aria-pressed="${!!on}" title="${esc(on ? T('Détacher ce nom') : seul ? T('Remettre ce nom') : T('C’est aussi lui ou elle : réunir'))}">${esc(n.nom)} <small>× ${nb(n.fois)}</small></button>`;
    /** les noms d'une ligne ; le premier est celui de sa carte, il ne se détache pas */
    const puces = p => { const [t, ...L] = p.noms, seul = new Set(rep().seul || []); return !L.length && !p.sembl.length ? '' : `<div class="dlu-qc"><span class="dlu-qn un">${esc(t.nom)} <small>× ${nb(t.fois)}</small></span>${L.map(n => puce(p, n, 1)).join('')}${p.sembl.flatMap(z => z.p.noms.map(n => puce(p, n, z.oui, z.hors || seul.has(n.cle)))).join('')}</div>`; };
    const lien = p => {
        const r = p.rel || p.lien?.lien || '', g = p.fiche?.gender || p.lien?.sexe || p.x.sexe || '', h = /^(male|M)$/.test(g), f = /^(female|F)$/.test(g); if (!r || p.lien?.de?.length) return p.lien?.de?.length ? T(r === 'child' ? 'Enfant de {n}' : r === 'parent' ? 'Père ou mère de {n}' : r === 'spouse' ? 'Époux ou épouse de {n}' : 'Frère ou sœur de {n}', {n: p.lien.de[0]}) : '';
        return r === 'child' ? (h ? T('Fils') : f ? T('Fille') : T('Enfant')) : r === 'spouse' ? (h ? T('Époux') : f ? T('Épouse') : T('Époux ou épouse')) : r === 'parent' ? (h ? T('Père') : f ? T('Mère') : T('Père ou mère')) : r === 'sibling' ? (h ? T('Frère') : f ? T('Sœur') : T('Frère ou sœur')) : '';
    };
    /** ce que la ligne dit, avec sa page */
    function dit(p, g) {
        const L = [], e = etat(p, g), x = p.per.x;
        if (g === 'famille') {
            const r = lien(p), st = e.k === 'pris' ? '' : e.k === 'lien' ? (fold(e.c.name) === fold(nomDe(p)) ? T('Sa fiche porte le même nom.') : e.auto ? T('Sa fiche, au même prénom : vérifie que c’est bien elle.') : '') : e.k === '' ? T('Une fiche porte déjà ce nom. Est-ce la même personne ?') : D.gens.get(fold(nomDe(p))) === 'wait' ? '' : Number(D.doc.person_id) ? T('Pas encore dans ta base.') : '';
            L.push([r && r + '.', st].filter(Boolean).map(esc).join(' ')); if (p.kin && !p.fiche) L.push(`${esc(T('Ton document écrit : « {t} »', {t: court(p.kin.t, 160)}))} ${page(p.kin.b)}`);
        } else if (g === 'reunis') { if (p.dit.length) L.push(`${esc(T('Écrit dans ton document :'))} ${p.dit.slice(0, 6).map(z => page(z.b)).join(' ')}`); if (e.k === '') L.push(esc(T('Une fiche porte déjà ce nom. Est-ce la même personne ?'))); } else if (g === 'doutes') L.push(p.deux ? `${esc(T('Ton document en parle au même endroit : « {t} »', {t: court(p.deux.t, 230)}))} ${page(p.deux.b)}` : esc(T('Ton document ne dit pas si c’est la même personne.')));
        else if (g === 'pas') { const a = p.pas?.ou?.find(a => B(a.b)); L.push(p.elle ? esc(T('Tu as dit que c’est {n}.', {n: lead()})) : `${esc(T('Ton document dit que c’est quelqu’un d’autre.'))} ${a ? page(a.b) : ''}`); }
        else L.push(`${x.ou[0] ? page(x.ou[0].b) : ''}${e.k === '' ? ' ' + esc(T('Une fiche porte déjà ce nom. Est-ce la même personne ?')) : ''}`);
        if (p.garde) L.push(`⚠️ ${esc(T('Attention, un homonyme : « {t} »', {t: court(p.garde.t, 200)}))} ${page(p.garde.b)}`);
        return L.filter(t => t && t.trim()).map(t => `<p>${t}</p>`).join('');
    }
    const ligne = (p, g) => {
        const nom = nomDe(p), seul = p.noms.length + p.sembl.length < 2, dr = g === 'pas' ? (lead() ? `<select data-qe="${esc(p.cle)}" data-nom="${esc(p.nom || p.tete.nom)}" aria-label="${esc(nom)}">${op('', '⛔ ' + T('Ce n’est pas {n}', {n: lead()}), !p.elle)}${op('1', T('C’est la même personne'), !!p.elle)}</select>` : '') : (g === 'doutes' ? `<select data-qd="${esc(p.cle)}" aria-label="${esc(nom)}">${op('', T('Je ne sais pas encore'), !p.rep)}${op('oui', T('La même personne'), p.rep === 'oui')}${op('non', T('Deux personnes différentes'), p.rep === 'non')}</select>` : '') + (g !== 'doutes' || p.rep === 'oui' ? ouVa(p, g) : '');
        return `<div class="dlu-qr"><div class="g"><div class="n"><b>${esc(nom)}</b>${X.versNom?.(p.per) || ''}${seul && !p.vide ? `<small>× ${nb(p.fois)}</small>` : ''}${p.vide ? '' : `<button type="button" class="dlu-qm" data-f="quimenu" data-q="${esc(p.cle)}" title="${esc(T('Plus d’actions'))}" aria-label="${esc(T('Plus d’actions pour « {n} »', {n: nom}))}">⋯</button>`}</div>${p.vide ? '' : puces(p)}${dit(p, g)}</div><div class="d">${dr}</div></div>`;
    };
    const bloc = (t, s, h) => `<div class="dlu-qb"><h4>${esc(t)}${s ? ` <small>${esc(s)}</small>` : ''}</h4>${h}</div>`;
    const N0 = k => etatS().plus[k] || {famille: 30, autres: 40}[k] || 8, suite = (k, L, g) => { const n = N0(k); return L.slice(0, n).map(p => ligne(p, g)).join('') + (L.length > n ? `<p class="pl"><button type="button" class="button secondary small" data-f="quiplus" data-k="${k}">${esc(T('et {n} autres', {n: nb(L.length - n)}))}</button></p>` : ''); };
    const POURQUOI = k => (k === 'toi' ? T('toi') : k === 'auteur' ? T('l’auteur du document') : k === 'roi' ? T('roi ou reine') : k === 'livre' ? T('auteur d’un livre') : T('mis à part par toi'));
    const vusA = () => { const q = fold(etatS().cher); return !q ? D.QQ.autres : D.QQ.autres.filter(p => fold(p.noms.map(n => n.nom).join(' ')).includes(q)); };
    const autresHtml = () => { const L = vusA(); return L.length ? suite('autres', L, 'autres') : `<p class="pl muted">${esc(T('Aucun nom.'))}</p>`; };
    function dessine() {
        const el = $('d5'), R = D.QQ, E = etatS(); if (!R) { el.innerHTML = ''; return; } if (cleP(proches()) !== K0) return void (retrier(), dessine()); // la fiche reliée vient d'arriver : sa famille aussi
        const q = rep(), dits = Object.entries(q.pas || {}).filter(([k, v]) => v && !R.pas.some(p => p.cle === k)).map(([cle, nom]) => ({cle, nom: String(nom), vide: 1, elle: 1, noms: [], sembl: [], per: {x: {s: 'gens', titre: String(nom), F: [{k: 'qui', v: String(nom)}], ou: [], key: ''}}})), pas = [...R.pas, ...dits], remis = Object.entries(misa()).filter(e => e[1] === 0).map(e => R.de.get(e[0])).filter(p => p && !p.mis), sorte = k => R.mis.some(p => p.mis === k), quoi = [sorte('toi') && T('toi'), (sorte('livre') || sorte('auteur')) && T('des auteurs'), sorte('roi') && T('des rois et des reines')].filter(Boolean).join(', '), n = lead();
        const H = [
            n && !Number(D.doc.person_id) && !D.demo ? `<div class="dlu-qi">${UI().notice('info', T('Relie d’abord {n} à sa fiche : l’app retrouvera sa famille toute seule.', {n}))}<button type="button" class="button secondary small" data-pas="1">${esc(T('Choisir sa fiche'))}</button></div>` : '',
            `<p class="dlu-qi">${esc(T('Dis une fois qui est qui : l’app s’en souvient pour tout le document. Un nom en pointillé ressemble à la personne : clique-le si c’est bien elle.'))}</p>`,
            R.famille.length ? bloc(n ? T('La famille de {n}', {n}) : T('Sa famille'), Number(D.doc.person_id) ? T('reliée à tes fiches') : '', suite('famille', R.famille, 'famille')) : '',
            R.reunis.length ? bloc(T('Une seule personne, plusieurs façons d’écrire son nom'), T('c’est ton document qui le dit'), suite('reunis', R.reunis, 'reunis')) : '',
            R.doutes.length ? bloc(T('Se ressemblent : à toi de dire'), T('l’app ne les réunit pas seule'), suite('doutes', R.doutes, 'doutes')) : '',
            pas.length ? bloc(T('À ne pas confondre'), n ? T('jamais proposé sur la fiche de {n}', {n}) : '', suite('pas', pas, 'pas')) : '',
            R.mis.length || remis.length ? bloc(T('Mis à part : {n}', {n: X.pl(R.mis.length, 'nom')}), quoi, `<div class="dlu-qc pl">${[...R.mis, ...remis].map(p => `<button type="button" class="dlu-qn${p.mis ? '' : ' ote'}" data-qx="${esc(p.cle)}" aria-pressed="${!!p.mis}" title="${esc(p.mis ? T('Le remettre avec les autres') : T('Le mettre à part'))}">${esc(p.tete.nom)}${p.mis ? ` <small>${esc(POURQUOI(p.mis))}</small>` : ''}</button>`).join('')}</div><p class="pl muted">${esc(T('Ils ne te sont pas proposés. Un clic en remet un avec les autres.'))}</p>`) : '',
            R.autres.length ? `<details class="dlu-qb" data-z="quia"${E.ouvert ? ' open' : ''}><summary>${esc(T('Les autres personnes citées : {n}', {n: nb(R.autres.length)}))}</summary><label class="pl"><span class="sr-only">${esc(T('Chercher un nom'))}</span><input type="text" data-qf placeholder="🔍 ${esc(T('Chercher un nom'))}" value="${esc(E.cher)}" autocomplete="off" spellcheck="false"></label><div data-z="quil">${E.ouvert ? autresHtml() : ''}</div></details>` : ''];
        el.innerHTML = `${H.join('')}<div class="dlu-qf"><button type="button" class="button" data-f="quiok">${esc(T('C’est bon, je vérifie'))}</button>${q.vu ? '' : `<button type="button" class="button secondary" data-f="quipasse">${esc(T('Passer cette étape'))}</button>`}<span class="muted">${esc(T('Tu peux revenir changer un nom à tout moment.'))}</span>${(q.oui || q.seul || q.non || q.pas || X.choix('mis')) ? `<button type="button" class="button secondary small" data-f="quireset">↺ ${esc(T('Remettre comme au départ'))}</button>` : ''}</div>`;
        chercher(visibles());
    }
    X.d5 = () => X.sansPerdre($('d5'), dessine); const refaire = () => { retrier(); if (D.step === 5) X.d5(); };
    X.quiArrive = () => { if (D.step === 5 && !D.home) X.d5(); else X.toutArrive(); };
    const visibles = () => { const R = D.QQ, E = etatS(), v = (k, L) => L.slice(0, N0(k)); return [...v('famille', R.famille), ...v('reunis', R.reunis), ...v('doutes', R.doutes).filter(p => p.rep === 'oui'), ...(E.ouvert ? v('autres', vusA()) : [])]; };
    /** les fiches qui portent déjà ces noms, demandées toutes ensemble : montrées, jamais choisies à ta place */
    async function chercher(L) {
        if (D.demo || RO()) return; const doc = D.doc, N = [...new Map(L.map(p => [fold(nomDe(p)), p])).entries()].filter(([k]) => k && !D.gens.has(k)).slice(0, 100); if (!N.length) return; N.forEach(([k]) => D.gens.set(k, 'wait'));
        let r = null; try { r = await api('dlu_people', {names: JSON.stringify(N.map(([, p]) => { const [first, last] = X.nomsDe(p.per.x, sx(p.per.x)); return {first, last, year: an(p.per.x)}; }))}); } catch (_) { /* sans réponse : rien n'est proposé, la carte redemandera */ }
        if (D.doc !== doc) return; N.forEach(([k], i) => { if (r) D.gens.set(k, r.people?.[i] || []); else D.gens.delete(k); }); if (r) X.apres(X.quiArrive);
    }

    /* ═════════ tes réponses ═════════ */
    const poserQui = q => { for (const k of ['oui', 'seul', 'non']) if (!q[k]?.length) delete q[k]; if (q.pas && !Object.keys(q.pas).length) delete q.pas; X.choisir('qui', Object.keys(q).length ? q : null); };
    const trouve = cle => { const R = D.QQ; for (const k of ['famille', 'reunis', 'doutes', 'pas', 'autres']) { const p = R[k].find(p => p.cle === cle); if (p) return p; } return null; };
    const clesDe = p => p.noms.map(n => n.cle), touche = (a, L, K) => L.includes(a[0]) && K.includes(a[1]) || L.includes(a[1]) && K.includes(a[0]);
    const sansNon = (q, a, b) => { q.non = (q.non || []).filter(k => { const [x, y] = String(k).split('|'); return !touche([x, y], a, b); }); };
    /** réunir ou détacher : ce que le document réunit se détache (seul), ce qui se ressemble se réunit (oui) */
    function basculer(cle, nom) {
        const p = trouve(cle), q = clone(rep()); if (!p) return; const z = p.sembl.find(z => clesDe(z.p).includes(nom)), seul = new Set(q.seul || []);
        if (seul.has(nom)) seul.delete(nom); else if (!z) seul.add(nom); else if (z.oui) { const K = clesDe(z.p), R = clesDe(p.per).filter(k => !K.includes(k)); q.oui = (q.oui || []).filter(a => !touche(a, K, R)); } else { (q.oui ||= []).push([p.cle, z.p.cle]); sansNon(q, clesDe(p), clesDe(z.p)); }
        q.seul = [...seul]; poserQui(q); refaire();
    }
    function repondre(cle, v) {
        const p = trouve(cle), q = clone(rep()); if (!p) return; const L = clesDe(p); for (const {p: z} of p.sembl) { const K = clesDe(z); q.oui = (q.oui || []).filter(a => !touche(a, L, K)); sansNon(q, L, K); if (v === 'oui') q.oui.push([p.cle, z.cle]); else if (v === 'non') q.non.push(p.cle + '|' + z.cle); }
        poserQui(q); refaire();
    }
    /** sa fiche, pour tous ses noms d'un coup */
    function poserFiche(p, g, v, c) {
        const x = p.per.x, s = {...sx(x), person: undefined}, av = s.s || ''; if (av === 'non') s.s = ''; for (const n of [x.titre, titre(x, s), ...p.per.noms.map(n => n.nom)]) D.quis.delete(fold(n));
        if (v === 'non') s.s = 'non'; else if (v === 'lien') { s.fiche = 'lien'; s.person = {id: Number(c.id), name: c.name}; D.quis.set(fold(x.titre), s.person); } else { s.fiche = v === 'nom' ? 'nom' : 'neuve'; s.qui = 1; if (!x.lien && v !== 'nom') s.fam = v === 'neuve' ? 'oui' : 'non'; }
        X.poser(x, s, (s.s || '') === av ? {} : {state: s.s || '', dest: s.dest || ''});
    }
    const retour = (msg, f) => { const doc = D.doc, av = [X.choix('qui'), X.choix('mis')]; f(); X.annulable(msg, () => { if (D.doc !== doc) return; X.choisir('qui', av[0]); X.choisir('mis', av[1]); refaire(); }); };
    /** réunir avec un nom que l'app n'a pas rapproché : tu le cherches parmi tous ceux du document */
    function reunirAvec(p) {
        const nom = nomDe(p), a = new Set(clesDe(p.per)), tous = [...D.QQ.de.entries()].filter(([k]) => !a.has(k)).map(([k, q]) => q.noms.find(n => n.cle === k)).filter(Boolean).sort((m, n) => n.fois - m.fois || m.nom.localeCompare(n.nom)), pres = n => (p.noms.some(m => m.l && n.l && (fold(m.l) === fold(n.l) || M().proche(m.l, n.l))) ? 0 : 1);
        const liste = v => { const q = fold(v), L = tous.filter(n => !q || fold(n.nom).includes(q)).sort((m, n) => pres(m) - pres(n)).slice(0, 40); return L.length ? L.map(n => `<button type="button" class="dlu-qn" data-qj="${esc(n.cle)}">${esc(n.nom)} <small>× ${nb(n.fois)}</small></button>`).join('') : `<span class="muted">${esc(T('Aucun nom.'))}</span>`; };
        const d = ext.openDialog({eyebrow: T('QUI EST QUI'), title: T('Réunir « {n} » avec un autre nom', {n: court(nom, 40)}), body: `<p>${esc(T('Choisis le nom, dans ce document, qui est la même personne.'))}</p><label class="dlu-qi"><span class="sr-only">${esc(T('Chercher un nom'))}</span><input type="text" data-qh placeholder="🔍 ${esc(T('Chercher un nom'))}" autocomplete="off" spellcheck="false"></label><div class="dlu-qc" data-ql data-i18n-off>${liste('')}</div>`, submitLabel: T('Fermer'), onSubmit: () => true});
        d.addEventListener('input', e => { if (e.target.matches('[data-qh]')) d.querySelector('[data-ql]').innerHTML = liste(e.target.value); });
        d.addEventListener('click', e => { const b = e.target.closest('[data-qj]'); if (!b) return; const k = b.dataset.qj, n = tous.find(n => n.cle === k); d.close(); retour(T('Réunis : {a} et {b}', {a: court(nom, 40), b: court(n.nom, 40)}), () => { const q = clone(rep()); q.seul = (q.seul || []).filter(z => z !== k); (q.oui ||= []).push([p.cle, k]); sansNon(q, clesDe(p.per), [k]); poserQui(q); refaire(); }); });
    }
    /** le nom de sa carte, choisi parmi ses écritures */
    const nommer = (p, n) => { const x = p.per.x, s = {...sx(x)}, v = {...(s.v || {})}, a = n.p, b = n.l; x.F.forEach((F, i) => { const k = X.cleF(x, i), w = F.k === 'prenom' ? a : F.k === 'nom' ? b : F.k === 'qui' ? n.nom : null; if (w !== null) { if (w === F.v) delete v[k]; else v[k] = w; } }); s.v = Object.keys(v).length ? v : undefined; X.poser(x, s, {}); };
    Object.assign(F2, {
        quiplus(b) { const k = b.dataset.k; etatS().plus[k] = N0(k) + 40; X.d5(); },
        /** ce qui est montré devient ta réponse : ses cartes iront droit au bon endroit */
        async quiok() { const id = Number(D.doc.person_id) || 0, h = D.fiches.get(id); if (id && !D.demo && (!h || h === 'wait')) { await X.chargerFiche(id); return X.d5(); } /* sa famille n'était pas encore arrivée : tu la vois d'abord */ const R = D.QQ; for (const g of ['famille', 'reunis']) for (const p of R[g]) { const s = sx(p.per.x), e = etat(p, g); if (!s.s && !s.fiche && e.auto) poserFiche(p, g, e.k, e.c); } X.choisir('qui', {...rep(), vu: 1}); X.aller(2); },
        quipasse() { X.choisir('qui', {...rep(), vu: 2}); X.aller(2); },
        quireset() { retour(T('Tout est comme au départ.'), () => { const v = rep().vu, dits = Object.keys(rep().pas || {}).length; X.choisir('qui', v ? {vu: v} : null); X.choisir('mis', null); if (dits) D.raw = X.extraire(D.model); refaire(); }); },
        quimenu(b) {
            const p = trouve(b.dataset.q); if (!p) return; const x = p.per.x, noms = [...new Map(p.per.noms.map(n => [fold(n.nom), n])).values()], ici = fold(nomDe(p)), u = B(x.ou[0]?.b)?.u;
            UI().menuAt(b, [...(x.faits?.length ? [{icon: '👤', label: T('Tout sur {n}', {n: court(nomDe(p), 40)}), run: () => X.toutSur(p.cle)}] : []), {icon: '＋', label: T('Réunir avec un autre nom…'), run: () => reunirAvec(p)}, ...(noms.length > 1 ? noms.slice(0, 12).map(n => ({icon: fold(n.nom) === ici ? '✓' : '✎', label: T('L’appeler « {n} »', {n: court(n.nom, 50)}), run: () => { nommer(p, n); X.d5(); }})) : []), '-', ...(u ? [{icon: '📄', label: T('Voir dans le document'), run: () => { X.quiCache(x) ? D.QQ && (D.page = u, D.pass = {...x.ou[0], u}, X.aller(2)) : X.allerA(x); }}] : []), ...(p.pas ? [] : [{icon: '–', label: T('Le mettre à part'), run: () => retour(T('Mis à part : {n}', {n: court(nomDe(p), 50)}), () => { X.choisir('mis', {...misa(), [p.cle]: 1}); refaire(); })}])], {title: nomDe(p)});
        },
    });
    const bind0 = X.bind; X.bind = root => {
        bind0(root);
        root.addEventListener('click', e => { const b = e.target.closest?.('[data-qn][data-qp],[data-qx]'); if (!b || RO()) return; const d = b.dataset; if (d.qx !== undefined) { const m = {...misa()}, p = D.QQ.de.get(d.qx); if (!p) return; if (p.mis) { if (m[d.qx] === 1) delete m[d.qx]; if (p.mis !== 'choix') m[d.qx] = 0; } else delete m[d.qx]; X.choisir('mis', m); return refaire(); } basculer(d.qp, d.qn); });
        root.addEventListener('change', async e => {
            const t = e.target, d = t.dataset; if (RO()) return;
            if (d.ec !== undefined) { const x = X.cur(); if (x) X.poser(x, X.lireCarte(x), {}); return; }
            if (d.qd !== undefined) return repondre(d.qd, t.value);
            if (d.qe !== undefined) { const q = clone(rep()); q.pas = {...(q.pas || {})}; if (t.value) q.pas[d.qe] = d.nom; else delete q.pas[d.qe]; poserQui(q); D.raw = X.extraire(D.model); return refaire(); } // c'est bien elle : tout le document est relu avec ce nom
            if (d.qs === undefined || !t.value) return; const p = trouve(d.qs), g = d.qg, v = t.value; if (!p) return;
            if (v === 'autre') { const c = await X.picker({title: T('Choisir la fiche')}); if (c?.id) poserFiche(p, g, 'lien', {id: c.id, name: c.title || c.name || c.label || ''}); } else if (v[0] === 'c' && /^c\d+$/.test(v)) { const c = [...fiches(p), etat(p, g).c].find(c => c && Number(c.id) === Number(v.slice(1))); if (c) poserFiche(p, g, 'lien', c); } else poserFiche(p, g, v);
            if (D.step === 6) X.d6(); else X.d5();
        });
        root.addEventListener('input', e => { if (e.target.dataset?.qf === undefined) return; etatS().cher = e.target.value; etatS().plus.autres = 0; const l = $('quil'); if (l) l.innerHTML = autresHtml(); chercher(visibles()); });
        root.addEventListener('toggle', e => { if (e.target.dataset?.z !== 'quia') return; const E = etatS(); if (E.ouvert === e.target.open) return; E.ouvert = e.target.open; const l = $('quil'); if (l && E.ouvert && !l.innerHTML) l.innerHTML = autresHtml(); if (E.ouvert) chercher(visibles()); }, true);
    };
})();
