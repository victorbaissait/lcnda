/* LCNDA — 📄 « Un document » : les cartes particulières. Une personne avec ce qu'un tableau en dit (chaque fait se coche ; l'enfant, le conjoint
 * ou le parent est relié à sa famille), un ménage de recensement, des noms à essayer, un tableau que l'app ne reconnaît pas (montré tel quel),
 * une recherche dite à plusieurs endroits (la même cote : une seule carte, avec toutes ses pages, et de quoi les séparer), une longue liste.
 * Rien n'est deviné en silence : ce qui n'est pas écrit dans le document est dit, et se change. La carte : -b.js ; ce qui range : -c.js,
 * puis lib/ranger_dest.php et lib/ranger_tableaux.php. */
(function () {
    'use strict';
    const X = window.LCNDA_EXT.documentLu, {A, UI, M, T, esc, RO, nb, pl, court, D, sx, B, wh, $, toast, api, F2, lead, dest, val, titre, couper, candidats, ficheDe, cur} = X;
    const fold = s => M().fold(s || ''), memeNom = (a, b) => M().memeNom(a, b), an = t => Number(/\b(1[0-9]{3}|20[0-9]{2})\b/.exec(t || '')?.[1]) || 0, ENLIEN = /^(child|parent|spouse)$/;

    /** « Âge réel : 23 » ; « Déjà vu ? Oui » */
    const paire = (a, b) => (/[?!:]$/.test(a) ? `${a} ${b}` : T('{a} : {b}', {a, b}));

    /* ═════════ une personne : sa place dans la famille ═════════ */
    const LIEN = {child: 'Enfant de {n}', parent: 'Père ou mère de {n}', spouse: 'Époux ou épouse de {n}'};
    const relDe = (x, s) => s.rel || (ENLIEN.test(x.lien || '') ? x.lien : 'child');
    /** de qui elle est l'enfant, le conjoint ou le parent : la personne du document, ou celle que le titre au-dessus nomme */
    const nomPar = x => x.de?.[0] || lead(), leadEst = x => !x.de?.length || !!lead() && memeNom(x.de[0], lead());
    function parentDe(x, s) {
        if (s.par?.id || s.par?.neuf) return s.par; if (leadEst(x)) return Number(D.doc.person_id) ? {id: Number(D.doc.person_id), name: D.doc.person?.name || lead()} : D.leadNeuf || (D.demo ? {id: -1, name: lead()} : null);
        return D.quis?.get(fold(x.de[0])) || (D.demo ? {id: -2, name: x.de[0]} : null);
    }
    const nomFiche = c => (c?.neuf ? [c.first, c.last].filter(Boolean).join(' ') : c?.name) || '';
    /** le nom de famille d'un enfant n'est pas toujours écrit : celui de son père (de sa mère, si on ne sait que ça) → dit sur la carte, à vérifier */
    function nomSuppose(x, s) {
        if (relDe(x, s) !== 'child') return ''; const p = parentDe(x, s), F = p?.id > 0 ? ficheDe(p.id) : null, l = F?.person ? F.person.last : couper(nomFiche(p) || nomPar(x))[1];
        return F?.person?.gender === 'female' ? (F.spouses.length === 1 ? couper(F.spouses[0].name)[1] : '') : l || '';
    }
    const V = (x, s, k) => { const i = x.F.findIndex(F => F.k === k); return i < 0 ? '' : String(val(x, x.F[i], i, s) ?? '').trim(); };
    const nomsDe = (x, s, k = dest(x, s)) => { const [a, b] = x.F[0]?.k === 'prenom' ? [V(x, s, 'prenom'), V(x, s, 'nom')] : couper(titre(x, s)); return [a, b || (k === 'lien' ? s.nf ?? nomSuppose(x, s) : '')]; };
    const neeEn = (x, s) => { const i = (x.faits || []).findIndex(f => f.ty === 'naissance'); return i < 0 ? 0 : an(s.fa?.[cles(x)[i]]?.v ?? x.faits[i].v); };
    const memePrenom = (a, b) => { a = fold(a); b = fold(b); return !!a && !!b && (a === b || a.startsWith(b + ' ') || b.startsWith(a + ' ')); };
    /** sa fiche, si elle est déjà reliée : le même prénom parmi ses enfants (ses conjoints, ses parents), une seule, et une année qui va avec */
    function retrouvee(x, s) {
        const p = parentDe(x, s), F = p?.id > 0 ? ficheDe(p.id) : null; if (!F) return null; const [a] = nomsDe(x, s), y = neeEn(x, s), r = relDe(x, s);
        const L = ((r === 'child' ? F.kids : r === 'spouse' ? F.spouses : F.parents) || []).filter(z => memePrenom(z.first || couper(z.name)[0], a) && !(z.year && y && Math.abs(z.year - y) > 2)); return L.length === 1 ? L[0] : null;
    }
    const ficheIci = (x, s, k = dest(x, s)) => (s.fiche === 'lien' && s.person?.id ? s.person : k === 'lien' && !s.fiche ? retrouvee(x, s) : null);
    /** son lien et sa fiche, en haut de la carte */
    X.lienHtml = (x, s) => {
        const r = relDe(x, s), n = court(nomFiche(parentDe(x, s)) || nomPar(x) || T('quelqu’un'), 40), ici = ficheIci(x, s, 'lien'), [a, b] = nomsDe(x, s, 'lien'), auto = !s.fiche && ici, L = (candidats([a, b].filter(Boolean).join(' '), neeEn(x, s)) || []).filter(z => Number(z.id) !== Number(ici?.id) && Number(z.id) !== Number(parentDe(x, s)?.id));
        const quoi = !ici && !s.fiche && L.length > 0, op = (v, t, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(t)}</option>`, ecrit = x.F.some(F => F.k === 'nom' && F.v) || x.F[0]?.k !== 'prenom';
        return `<label class="w">${esc(T('Son lien'))}<select data-k="rel">${Object.entries(LIEN).map(([k, t]) => op(k, T(t, {n}), k === r)).join('')}</select></label><label class="w">${esc(T('Sa fiche'))}<select data-sf>${quoi ? op('', T('Choisis…'), true) : ''}${ici ? op('ici', `👤 ${ici.name}${ici.year ? ` (${ici.year})` : ''}`, true) : ''}${L.slice(0, 12).map(z => op('c' + z.id, `👤 ${z.name}${z.years ? ` (${z.years})` : ''}`)).join('')}${op('neuve', '＋ ' + T('Nouvelle fiche'), !ici && !quoi)}${D.demo ? '' : op('autre', T('Choisir une fiche…'))}</select></label>
${auto ? `<p class="w muted">${esc(T('Trouvée sur la fiche de {n}, au même prénom : vérifie que c’est bien elle.', {n}))}</p>` : ''}${quoi ? X.memeHtml(L) : ''}
${!ici && !ecrit ? `<label class="w">${esc(T('Nom de la fiche'))}<input type="text" data-nf value="${esc(b)}" autocomplete="off" maxlength="120"><small>${esc(b ? T('Pas écrit à cet endroit du document : c’est celui de sa famille, à vérifier.') : T('Pas écrit à cet endroit du document.'))}</small></label>` : ''}
${!ici && X.vivant(x) ? `<label class="w dlu-ck"><input type="checkbox" data-k="viv"${s.viv === 'non' ? '' : ' checked'}> <span>${esc(T('Peut-être vivante : cachée aux invités'))}<small>${esc(T('Le document donne une date récente.'))}</small></span></label>` : ''}`;
    };
    /** à quelle fiche on la relie, sous « Où ça va » */
    X.lienOu = (x, s) => {
        const p = parentDe(x, s), n = nomPar(x), [av, ap] = T(LIEN[relDe(x, s)], {n: '\u0001'}).split('\u0001').map(t => t.trim() && `<b>${esc(t.trim())}</b>`); /* la phrase entière, le nom à la place que la langue lui donne */ if (p) return `<div class="dlu-cible">${av} <span class="dlu-pris">👤 ${esc(nomFiche(p))}${p.neuf ? ` <small>${esc(T('nouvelle fiche'))}</small>` : ''}</span> ${ap || ''}${D.demo ? '' : `<button type="button" class="button secondary small" data-f="parfiche">${esc(T('Changer'))}</button>`}</div>`;
        return `<div class="dlu-cible"><b>${esc(n ? T('Sur quelle fiche mettre « {n} » ?', {n: court(n, 50)}) : T('Sur quelle fiche ?'))}</b> ${(candidats(n) || []).slice(0, 5).map(z => `<button type="button" class="button secondary small" data-par="${z.id}">${esc(z.name)}${z.years ? esc(` (${z.years})`) : ''}</button>`).join(' ')}<button type="button" class="button secondary small" data-f="parfiche">${esc(T('Choisir une fiche…'))}</button></div>`;
    };
    /** « enfant de Pierre Mazaud », sous le bouton */
    X.lienDit = (x, s) => T(LIEN[relDe(x, s)], {n: court(nomFiche(parentDe(x, s)) || nomPar(x) || '…', 40)});
    const poseParent = (x, s, c) => { if (leadEst(x)) { if (c.id) X.lierLead(c); else D.leadNeuf = c; s.par = undefined; } else s.par = c; };
    Object.assign(F2, {
        async parfiche() { const x = cur(); if (!x) return; const s = X.lireCarte(x); D.st[x.key] = s; const c = await X.choisirFiche(nomPar(x), {outside: false}); if (!c || cur() !== x) return; poseParent(x, s, c); X.poser(x, s, {}); X.carte(); },
    });

    /* ═════════ ce que le document en dit : un fait par ligne ═════════ */
    /** un repère par fait qui tient quand le document est relu : sa sorte, et son rang quand il y en a deux */
    function cles(x) { return x.cfa ||= (N => (x.faits || []).map(f => { const n = N[f.ty] = (N[f.ty] ?? -1) + 1; return n ? `${f.ty}-${n}` : f.ty; }))({}); }
    const TY = k => M().TYPES.find(z => z[0] === k), AUTRES = {pere: 'Père', mere: 'Mère', enfant: 'Enfant'}, NOMMENT = /^(mariage|pere|mere|enfant)$/;
    const nomFait = f => (f.ty === 'note' ? f.nom || T('Une note') : T(AUTRES[f.ty] || TY(f.ty)?.[2] || f.nom));
    /** la date comme la colonne la dit : « Né vers | 1843 » → « vers 1843 » ; « Né entre | mai 1843 et juin 1844 » → « entre mai 1843 et juin 1844 » */
    function dateDite(f, v, d) {
        if (!d) return ''; const h = fold(f.nom), L = M().dates(v), m = /^(\d{4})\s*[-–—]\s*(\d{4})$/.exec(d.trim()); if (m) return `entre ${m[1]} et ${m[2]}`; if (/(^| )entre( |$)/.test(h) && L.length > 1) return `entre ${L[0].raw} et ${L[1].raw}`;
        return /(^| )(vers|environ)( |$)/.test(h) && !/^(?:vers|ca\b|env|v\.|avant|après|entre)/i.test(d) ? `vers ${d}` : d;
    }
    const texteDe = (f, z) => String(z.v ?? f.v ?? '').trim(), lieuDit = (f, z) => String(z.l ?? f.lieu?.v ?? '').trim();
    /** quelqu'un que le fait nomme : son nom, ce que la case en dit d'autre, et les fiches possibles (les liens déjà là d'abord) → null si personne n'y est nommé */
    function quelquun(x, s, f, z, k) {
        const t = texteDe(f, z), [, moi] = nomsDe(x, s, k), ici = ficheIci(x, s, k), F = ici?.id > 0 ? ficheDe(ici.id) : null; let nom = '', p = {};
        if (f.ty === 'mariage') { const n = M().noces(t), a = n.naissance ? M().vie(n.naissance) : {}, b = n.mort ? M().vie(n.mort) : {}, y = an(n.date); nom = n.nom || ''; p = {gender: x.sexe && (!y || y < 2000) ? (x.sexe === 'F' ? 'M' : 'F') : '', ...(n.reste && M().emploi(n.reste) ? {occupation: n.reste} : {}), ...(a.date || a.place ? {birth: a.date || '', birth_place: a.place || ''} : {}), ...(b.date || b.place ? {death: b.date || '', death_place: b.place || ''} : {})}; }
        else if (f.ty === 'enfant') { const e = M().enfant(t); if (!e) return null; const u = (x.faits || []).filter(g => g.ty === 'mariage'), pere = x.sexe === 'M' || !x.sexe && !u.length ? moi : x.sexe === 'F' && u.length === 1 ? couper(M().noces(texteDe(u[0], s.fa?.[cles(x)[x.faits.indexOf(u[0])]] || {})).nom || '')[1] : ''; nom = z.n ?? [e.prenom, pere].filter(Boolean).join(' '); p = {gender: e.sexe, ...(e.ne ? {birth: e.ne} : {})}; }
        else { nom = t.split(/[,;(]/)[0].trim(); p = {gender: f.ty === 'pere' ? 'M' : 'F'}; }
        if (!nom) return null; const [first, last] = couper(nom), deja = ((F && (f.ty === 'mariage' ? F.spouses : f.ty === 'enfant' ? F.kids : F.parents)) || []).filter(q => memeNom(q.name, nom) || f.ty === 'enfant' && memePrenom(q.first, first)), C = candidats(nom, an(p.birth)), L = (C || []).filter(q => !deja.some(d => d.id === Number(q.id)) && Number(q.id) !== Number(ici?.id) && Number(q.id) !== Number(parentDe(x, s)?.id));
        const fam = k === 'lien' || s.fam === 'oui', d = deja.length === 1 ? String(deja[0].id) : !fam ? 'nom' : deja.length || L.length || !C && !D.demo ? '' : 'neuf'; return {nom, first, last, p, deja, L, d, v: z.p ?? d};
    }
    /** ce qu'un fait coché devient, en morceaux pour lib/ranger_tableaux.php ; [] : ce n'est qu'une note */
    function morceaux(x, s, f, z, k) {
        const t = texteDe(f, z), l = lieuDit(f, z); if (!t && !l) return []; const a = f.a || f.lieu?.a, ailleurs = a && a.b !== x.ou[0].b, u = {...(ailleurs ? {page: X.pageTxt(B(a.b).u), file_page: B(a.b).u, quote: phraseEn(a)} : {}), ...(f.deg ? {degree: f.deg} : {}), ...(z.c && z.c !== 'lieu' ? {conflict: z.c} : {})}, sl = z.c === 'lieu', plusLieu = (t, w) => [t, sl && w && !fold(t || '').includes(fold(w)) ? w : ''].filter(Boolean).join(', '), ev = (tag, o) => ({dest: 'evt', ...u, event: {tag, ...o}});
        const qq = NOMMENT.test(f.ty) ? quelquun(x, s, f, z, k) : null, autre = !qq || qq.v === 'nom' ? null : Number(qq.v) ? {related_id: Number(qq.v)} : qq.v === 'choisie' && z.pp?.id ? {related_id: Number(z.pp.id)} : qq.v === 'neuf' ? {related: {first: qq.first, last: qq.last, ...qq.p, outside: k === 'lien' || s.fam === 'oui' ? 0 : 1, ...(X.vivant(x) && s.viv !== 'non' && !qq.p.death ? {living: 1} : {})}} : {demande: qq.nom};
        if (f.ty === 'naissance' || f.ty === 'mort') { const d = M().vie(t); return [ev(f.ty === 'mort' ? 'DEAT' : 'BIRT', {date: dateDite(f, t, d.date), place: sl ? '' : l || d.place || '', text: plusLieu(d.text, l || d.place)})]; }
        if (f.ty === 'mariage') { const n = M().noces(t), dit = [qq && !autre ? T('avec {n}', {n: qq.nom}) : '', n.reste && !(autre?.related && qq.p.occupation) ? n.reste : ''].filter(Boolean).join(', '); const m = {date: n.date || '', place: sl ? '' : l || n.place || '', text: plusLieu(dit, l || n.place)}; return [autre && !autre.demande && !m.date && !m.place && !m.text ? {dest: 'lien', ...u, relation: 'spouse', ...autre} : {...ev('MARR', m), ...(autre || {})}]; } // seulement avec qui : le couple, sans un mariage vide
        if (f.ty === 'metier') return M().metiers(t).map(g => ev('OCCU', {text: g.v, date: g.date || ''}));
        if (f.ty === 'domicile') { const d = M().vie(t), m = /,\s*(\p{Lu}[^,\d]*)$/u.exec(t); return [ev('RESI', {date: d.date || '', place: l || (d.date ? d.place || '' : m?.[1].trim() || ''), text: t})]; }
        if (NOMMENT.test(f.ty)) return autre ? [{dest: 'lien', ...u, relation: f.ty === 'enfant' ? 'child' : 'parent', ...autre}] : [];
        const g = TY(f.ty)?.[4]; if (!g) return []; const d = M().vie(t); return [{...ev(g, {date: d.date || '', place: l || d.place || '', text: t}), ...(g === 'EVEN' ? {title: nomFait(f)} : {})}];
    }
    const phraseEn = a => { const b = B(a.b); return !b ? '' : (b.t === 'tr' ? X.ligneTxt(b) : M().phrase(D.model, a)).slice(0, 1900); };
    /** ce que sa fiche en dit déjà (comparé par le serveur, avec la règle qui servira à ranger) → {k: pareil|complete|autre, t} */
    function etat(x, s, f, z, k) {
        const ici = ficheIci(x, s, k), F = ici?.id > 0 && !D.demo ? ficheDe(ici.id) : null; if (!F) return null;
        if (f.ty === 'metier') { const dits = [F.person?.occupation, ...(F.events || []).filter(e => /OCCU/.test(e.tag || '')).map(e => e.text || e.title)].filter(Boolean).flatMap(w => M().metiers(String(w)).map(g => fold(g.v))), L = M().metiers(texteDe(f, z)); return L.length && L.every(g => dits.includes(fold(g.v))) ? {k: 'pareil', t: ''} : null; }
        if (/^(pere|mere|enfant)$/.test(f.ty)) { const q = quelquun(x, s, f, z, k); return q && q.deja.some(d => String(d.id) === q.v) ? {k: 'pareil', t: ''} : null; }
        if (!/^(naissance|mort|mariage)$/.test(f.ty)) return null; const m = morceaux(x, s, f, {...z, c: undefined}, k)[0]; if (m && !m.event) return m.related_id && (F.spouses || []).some(p => Number(p.id) === m.related_id) ? {k: 'pareil', t: ''} : null; return m ? X.verifie(ici.id, m.event.tag, m.event.date, m.event.place, m.related_id || 0) : null;
    }
    /** ce que l'app a compris, quand ce n'est pas mot pour mot ce qui est écrit */
    function compris(x, s, f, z, k) {
        const m = morceaux(x, s, f, z, k), t = texteDe(f, z); if (!m.length) return ''; if (f.ty === 'metier') return m.length > 1 ? T('{n} : {l}', {n: pl(m.length, 'profession'), l: m.map(g => g.event.text + (g.event.date ? ` (${g.event.date})` : '')).join(', ')}) : '';
        const e = m[0].event; if (!e) return ''; const c = [e.date, e.place].filter(Boolean).join(', '); return c && fold(c) !== fold([t, lieuDit(f, z)].filter(Boolean).join(', ')) ? c : '';
    }
    function ligneFait(x, s, k, f, c, seul) {
        const z = s.fa?.[c] || {}, t = texteDe(f, z), note = f.ty === 'note' || seul, e = note ? null : etat(x, s, f, z, k), dit = note ? '' : compris(x, s, f, z, k), qq = !note && NOMMENT.test(f.ty) ? quelquun(x, s, f, z, k) : null, u = f.a && B(f.a.b)?.u, op = (v, w, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(w)}</option>`, ch = z.v !== undefined && z.v !== f.v;
        const choix = !qq ? '' : `<label class="dlu-l1"><span>${esc(f.ty === 'mariage' ? T('Avec') : T('Sa fiche'))}</span><select data-fp="${c}" data-d="${esc(qq.d)}">${qq.v === '' ? op('', T('Est-ce l’une de ces fiches ?'), true) : ''}${qq.v === 'choisie' && z.pp ? op('choisie', `👤 ${z.pp.name}`, true) : ''}${[...qq.deja, ...qq.L.slice(0, 10)].map(q => op(String(q.id), `👤 ${q.name}${q.years ? ` (${q.years})` : ''}`, String(q.id) === qq.v)).join('')}${op('neuf', '＋ ' + T('Nouvelle fiche : {n}', {n: qq.nom}), qq.v === 'neuf')}${op('nom', T('Juste noter son nom'), qq.v === 'nom')}${D.demo ? '' : op('autre', T('Choisir une fiche…'))}</select></label>${f.ty === 'enfant' && qq.v === 'neuf' ? `<label class="dlu-l1"><span>${esc(T('Nom de la personne'))}</span><input type="text" data-fn="${c}" value="${esc(qq.nom)}" autocomplete="off" maxlength="160"></label><small>${esc(qq.last ? T('Le nom de famille n’est pas écrit ici : vérifie-le.') : T('Le nom de famille n’est pas écrit ici : ajoute-le si tu le connais.'))}</small>` : ''}`;
        const dis = e?.k === 'pareil' ? `<small>${esc(T('déjà sur sa fiche : seule la source est ajoutée'))}</small>` : e?.k === 'complete' ? `<small>${esc(T('Sa fiche a déjà cet événement :'))} ${esc(e.t || T('sans date ni lieu'))}. ${esc(T('Il sera complété.'))}</small>` : e?.k === 'autre' ? (w => `<small class="ch">${esc(w)} ${esc(e.t)}</small><select data-fc="${c}" aria-label="${esc(w)} ${esc(e.t)}">${X.versions({...e, d: e.d || dit || t}).map(([v, u]) => op(v, u, X.version(e, z.c) === v)).join('')}</select>`)(e.lieu ? T('Même date, autre lieu sur sa fiche :') : T('Sa fiche dit autre chose :')) : '';
        return `<div class="dlu-met"><input type="checkbox" data-fa="${c}" aria-label="${esc(nomFait(f))} : ${esc(t || lieuDit(f, z))}"${z.no ? '' : ' checked'}><span><b>${f.ico || '📝'} ${esc(nomFait(f))}</b>${f.v || !f.lieu ? `<input type="text" data-fv="${c}" value="${esc(z.v ?? f.v)}" aria-label="${esc(nomFait(f))}" autocomplete="off">` : ''}${f.lieu ? `<input type="text" data-fl="${c}" value="${esc(z.l ?? f.lieu.v)}" aria-label="${esc(nomFait(f))} : ${esc(T('Lieu'))}" autocomplete="off">` : ''}${dit ? `<small>→ ${esc(dit)}</small>` : ''}${choix}${dis}${ch ? `<small class="ch">${esc(T('changé par toi. Le document écrit : « {t} »', {t: court(f.v, 70)}))}</small>` : ''}${u && u !== x.u ? `<button type="button" class="dlu-p" data-voir="${u}">${esc(wh(u))}</button>` : ''}</span></div>`;
    }
    function faitsHtml(x, s, k) {
        if (!x.faits?.length || !/^(dossier|lien)$/.test(k)) return ''; const C = cles(x), seul = k === 'dossier' && s.fiche === 'nom', o = x.faits.map((f, i) => [f, C[i]]).sort((a, b) => (a[0].ty === 'note') - (b[0].ty === 'note'));
        return `<fieldset class="dlu-qui dlu-fa"><legend>${esc(T('Ce que le document en dit'))}</legend>${o.map(([f, c]) => ligneFait(x, s, k, f, c, seul)).join('')}${k === 'dossier' && !seul && x.faits.some(f => f.ty === 'note') ? `<p class="muted">${esc(T('Les 📝 vont dans la note de son dossier, le reste sur sa fiche.'))}</p>` : ''}</fieldset>`;
    }
    /** les faits cochés : {plus : ce qui va sur sa fiche, notes : le reste, en lignes} */
    X.faitsIt = (x, s, k) => {
        const plus = [], notes = [], C = cles(x), seul = k === 'dossier' && s.fiche === 'nom', vus = new Set();
        (x.faits || []).forEach((f, i) => { const z = s.fa?.[C[i]] || {}; if (z.no) return; let L = seul ? [] : morceaux(x, s, f, z, k); const a = L.find(m => m.demande); if (a) { $('carte')?.querySelector(`[data-fp="${C[i]}"]`)?.focus(); throw new Error(T('« {n} » : dis si c’est une fiche que tu as déjà.', {n: a.demande})); } if (L.length) { const deux = /^(naissance|mort)$/.test(f.ty) && vus.has(f.ty); vus.add(f.ty); if (deux) L[0].conflict = 'deux'; else if (!z.c) { const e = etat(x, s, f, z, k); if (e?.k === 'autre' && e.lieu) L = morceaux(x, s, f, {...z, c: 'lieu'}, k); else if (e?.k === 'autre') L[0].conflict = 'fiche'; } /* le choix montré d’office : ta fiche reste, le document est noté */ return plus.push(...L); } const t = [texteDe(f, z), lieuDit(f, z)].filter(Boolean).join(', '); if (t) notes.push(paire(nomFait(f), t)); });
        return {plus: plus.slice(0, 39), notes: notes.join('\n')};
    };
    /** relier quelqu'un à sa famille, avec ses faits */
    X.lienIt = async (x, s, it) => {
        let p = parentDe(x, s); if (!p) { const c = await X.choisirFiche(nomPar(x), {outside: false}); if (!c) return null; poseParent(x, s, c); p = c; }
        if (p.id > 0 && !D.demo) { const la = D.fiches.get(p.id); if (!la || la === 'wait') { await X.chargerFiche(p.id); if (!s.fiche && retrouvee(x, s)) { D.st[x.key] = s; X.carte(); toast(T('Sa fiche existe déjà : regarde la carte, puis ajoute.')); return null; } } } // jamais deux fiches parce que la réponse tardait
        const ici = ficheIci(x, s, 'lien'), [a, b] = nomsDe(x, s, 'lien'); if (!ici && !a && !b) throw new Error(T('Écris au moins un nom ou un prénom.')); const {plus, notes} = X.faitsIt(x, s, 'lien');
        Object.assign(it, {relation: relDe(x, s)}, p.id > 0 ? {person_id: p.id} : p.neuf ? {person: {first: p.first, last: p.last, outside: p.outside ? 1 : 0}} : {}, ici ? {related_id: Number(ici.id)} : {related: {first: a, last: b, gender: x.sexe || '', outside: 0, ...(X.vivant(x) && s.viv !== 'non' ? {living: 1} : {})}});
        if (notes) plus.push({dest: 'note', title: T('Ce que le document en dit'), text: notes}); plus.push(...X.ecritsIt(x, s)); if (plus.length) it.plus = plus.slice(0, 40); return it;
    };
    /** après l'envoi : sa fiche existe, les passages suivants qui la nomment iront dessus */
    X.adopterLien = (x, s, it, pid, rid) => {
        const p = it.person; if (p && pid) poseParent(x, s, {id: pid, name: [p.first, p.last].filter(Boolean).join(' ')}); if (!rid) return; const n = it.related ? [it.related.first, it.related.last].filter(Boolean).join(' ') : ficheIci(x, s, 'lien')?.name || titre(x, s);
        s.person = {id: rid, name: n}; s.fiche = 'lien'; D.quis.set(fold(n), s.person); if (!D.quis.has(fold(titre(x, s)))) D.quis.set(fold(titre(x, s)), s.person); (X.fichesTouchees = [pid, rid]).forEach(X.oublierFiche);
    };

    /* ═════════ un ménage de recensement ═════════ */
    const nomMembre = m => [m.prenom?.v, String(m.nom?.v || '').split(',')[0]].filter(Boolean).join(' ').trim();
    /** la fiche d'un membre : quelqu'un de la famille déjà reliée (même nom, ou même prénom et un âge qui va avec) ; sinon c'est à toi de dire */
    function membre(x, s, m, i) {
        const z = s.mb?.[i] || {}, n = nomMembre(m), y = an(V(x, s, 'an')), ne = y && Number(m.age?.v?.match(/\d+/)?.[0]) ? y - Number(m.age.v.match(/\d+/)[0]) : 0, id = Number(D.doc.person_id) || 0, F = id ? ficheDe(id) : null, F0 = F?.person ? [{id, name: F.person.name, first: F.person.first, year: an(F.events?.find(e => e.tag === 'BIRT')?.year)}, ...F.spouses, ...F.kids, ...(F.parents || [])] : [];
        const bons = F0.filter(p => memeNom(p.name, n) || memePrenom(p.first || couper(p.name)[0], m.prenom?.v) && p.year && ne && Math.abs(p.year - ne) < 5), L = (candidats(n, ne) || []).filter(p => !F0.some(q => q.id === Number(p.id))), d = bons.length === 1 ? String(bons[0].id) : 'nom'; return {n, F0: [...bons, ...F0.filter(p => !bons.includes(p))], L: L.filter(p => memeNom(p.name, n)).concat(L.filter(p => !memeNom(p.name, n))), dit: !bons.length && L.some(p => memeNom(p.name, n)), d, v: z.p ?? d, z};
    }
    function menageHtml(x, s, k) {
        if (k !== 'menage') return ''; const G = x.membres.map((m, i) => membre(x, s, m, i)), op = (v, w, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(w)}</option>`;
        return `<div class="dlu-ch"><label class="w">${esc(T('Lieu'))}<input type="text" data-k="lieu" value="${esc(s.lieu ?? '')}" placeholder="${esc(T('Pas écrit'))}" autocomplete="off"></label></div><fieldset class="dlu-qui dlu-fa"><legend>${esc(T('Qui y vit : dis qui a déjà sa fiche'))}</legend>${G.some(g => !g.z.no && g.v !== 'nom') ? '' : `<p class="dlu-al">${esc(T('Choisis la fiche d’au moins une personne : le ménage se range sur elle.'))}</p>`}${x.membres.map((m, i) => { const g = G[i], dit = [m.age?.v && (/^\d+$/.test(m.age.v) ? T('{n} ans', {n: m.age.v}) : m.age.v), m.situ?.v, m.metier?.v, m.lieu?.v, ...(m.plus || []).map(q => paire(q.nom, q.v))].filter(Boolean).join(', '); return `<div class="dlu-met"><input type="checkbox" data-mb="${i}" aria-label="${esc(g.n)}"${g.z.no ? '' : ' checked'}><span><b>${esc([m.prenom?.v, m.nom?.v].filter(Boolean).join(' '))}</b>${dit ? `<small>${esc(dit)}</small>` : ''}<select data-mp="${i}" data-d="${esc(g.d)}" aria-label="${esc(T('Sa fiche'))} : ${esc(g.n)}">${op('nom', T('Aucune, juste son nom'), g.v === 'nom')}${g.v === 'choisie' && g.z.pp ? op('choisie', `👤 ${g.z.pp.name}`, true) : ''}${[...g.F0, ...g.L.slice(0, 8)].map(p => op(String(p.id), `👤 ${p.name}${p.years ? ` (${p.years})` : p.year ? ` (${p.year})` : ''}`, String(p.id) === g.v)).join('')}${D.demo ? '' : op('autre', T('Choisir une fiche…'))}</select>${g.v === 'nom' && g.dit ? `<small class="ch">${esc(T('Une fiche porte déjà ce nom : choisis-la si c’est la même personne.'))}</small>` : ''}</span></div>`; }).join('')}</fieldset>`;
    }
    X.menageIt = (x, s, it) => {
        const id = Number(D.doc.person_id) || 0, L = x.membres.map((m, i) => [m, membre(x, s, m, i)]).filter(([, g]) => !g.z.no).map(([m, g]) => { const [first, last] = m.prenom || m.nom ? [m.prenom?.v || '', String(m.nom?.v || '').split(',')[0].trim()] : couper(g.n), pid = g.v === 'choisie' ? Number(g.z.pp?.id) || 0 : Number(g.v) || 0, reste = [String(m.nom?.v || '').split(',').slice(1).join(',').trim(), ...(m.plus || []).map(q => paire(q.nom, q.v))].filter(Boolean).join('\n'); return {first, last, ...(pid ? {person_id: pid} : {}), age: m.age?.v || '', birth_place: m.lieu?.v || '', occupation: m.metier?.v || '', position: m.situ?.v || '', extra: reste}; });
        const p = L.find(m => m.person_id === id) || L.find(m => m.person_id); if (!p && !D.demo) { $('carte')?.querySelector('[data-mp]')?.focus(); throw new Error(T('Dis d’abord qui, dans ce ménage, a déjà sa fiche.')); }
        if (p) { it.person_id = p.person_id; p.main = 1; } it.title = x.titre; it.menage = {year: V(x, s, 'an'), place: String(s.lieu || '').trim(), members: L}; return it;
    };

    /* ═════════ des noms à essayer ═════════ */
    const noteEssai = e => [e.pour && paire(e.pour.nom, e.pour.v), ...(e.plus || []).map(q => paire(q.nom, q.v))].filter(Boolean).join(' · ');
    const essaiHtml = (x, s) => `<fieldset class="dlu-qui dlu-fa"><legend>${esc(T('Les noms à garder'))}</legend>${x.essais.reduce((G, e, i) => { const n = noteEssai(e), g = G.at(-1); if (g && g.n === n) g.L.push(i); else G.push({n, L: [i]}); return G; }, []).map(g => `<div class="dlu-es">${g.L.map(i => `<label><input type="checkbox" data-es="${i}"${(s.es || []).includes(i) ? '' : ' checked'}> <span>${esc(x.essais[i].v)}</span></label>`).join('')}${g.n ? `<small>${esc(g.n)}</small>` : ''}</div>`).join('')}<p class="muted">${esc(T('Ils forment un tableau dans l’enquête : tu y coches ceux que tu as essayés.'))}</p></fieldset>`;
    X.essaiIt = (x, s, it) => { const L = x.essais.filter((_, i) => !(s.es || []).includes(i)); if (!L.length) throw new Error(T('Coche au moins un nom.')); it.essais = L.map(e => ({nom: e.v, note: noteEssai(e)})); return it; };

    /* ═════════ un tableau que l'app ne reconnaît pas ═════════ */
    const lignesT = x => (x.T?.lignes || []).map(B).filter(Boolean), teteT = x => { const L = lignesT(x), n = Math.max(0, ...L.map(b => b.cells.length)), h = x.T?.tete || []; return Array.from({length: n}, (_, i) => h[i] || T('Colonne {n}', {n: i + 1})); };
    function tableauHtml(x) { const L = lignesT(x), h = teteT(x), max = 60; return `<div class="dlu-tb" tabindex="0" role="region" aria-label="${esc(x.titre)}"><table><thead><tr>${h.map(t => `<th>${esc(t)}</th>`).join('')}</tr></thead><tbody>${L.slice(0, max).map(b => `<tr>${h.map((_, i) => `<td>${esc(b.cells[i]?.text || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${L.length > max ? `<p class="muted">${esc(T('… et {n}', {n: pl(L.length - max, 'autre ligne', 'autres lignes')}))}</p>` : ''}`; }
    X.tableauIt = (x, s, k, it) => { const L = lignesT(x), h = teteT(x); if (k === 'tableau') it.tableau = {head: h, rows: L.map(b => h.map((_, i) => b.cells[i]?.text || ''))}; else it.text = [h.join(' · '), ...L.map(b => h.map((_, i) => b.cells[i]?.text || '').join(' · '))].join('\n').slice(0, 7000); return it; };

    /* ═════════ la même cote, à plusieurs endroits ═════════ */
    /** les autres passages réunis sous cette carte → [{x, u, titre, detail}] */
    const reunis = X.reunis = x => (x.groupe || []).map(i => D.raw?.[i]).filter(Boolean).map(y => ({x: y, u: B(y.ou[0].b)?.u || 1, titre: X.titre(y, {}), detail: y.F.filter(F => !/^(faire|cote|pri|preuve|type)$/.test(F.k) && F.v && fold(F.v) !== fold(y.titre)).map(F => F.v).join(' · ')}));
    /** en lignes, pour l'enquête : « p. 87 : lire le registre » */
    X.reunisTxt = x => reunis(x).map(z => T('{a} : {b}', {a: wh(z.u), b: [z.titre, z.detail].filter(Boolean).join(' · ')})).join('\n');
    function coteHtml(x) {
        const box = x.box === 2 ? `<p class="muted">☑ ${esc(T('Cette case est déjà cochée dans le document.'))}</p>` : '', L = reunis(x), sep = x.cc && (X.choix('separes') || []).includes(x.cc); if (!L.length) return box + (sep ? `<p class="dlu-row"><button type="button" class="dlu-p" data-f="reunir">${esc(T('Réunir les passages de la même cote'))}</button></p>` : '');
        return `${box}<div class="dlu-up g"><b>${esc(T('La même cote, ailleurs dans le document :'))}</b><ul>${L.map(z => `<li><button type="button" class="dlu-p" data-voir="${z.u}">${esc(wh(z.u))}</button> ${esc(court(z.titre, 160))}${z.detail ? ` <small>${esc(court(z.detail, 160))}</small>` : ''}</li>`).join('')}</ul><div class="dlu-row"><span class="muted">${esc(T('Une seule ligne pour toutes : elles partent ensemble.'))}</span><button type="button" class="button secondary small" data-f="separer">${esc(T('Séparer'))}</button></div></div>`;
    }
    const cotes = (f, dit) => { const x = cur(); if (!x?.cc) return; const av = X.choix('separes') || [], L = f(av.filter(k => k !== x.cc), x.cc), refait = v => { X.choisir('separes', v); X.batir(); X.liste(D.q); if (!cur()) D.sel = D.list.find(z => z.cc === x.cc)?.key || D.list[0]?.key || null; X.draw(); }; refait(L); X.dire0(dit, () => refait(av)); };
    Object.assign(F2, {separer: () => cotes((l, k) => [...l, k], T('Séparées : chaque passage a sa carte.')), reunir: () => cotes(l => l, T('Réunies : une seule carte pour cette cote.'))});
    /** un message avec ↶, pour un choix de lecture (rien n'est entré dans l'app) */
    X.dire0 = (m, retour) => A().undoToast?.(m, {undo: async () => { if (!D.home) retour(); }});

    /* ═════════ le plan d'action : ce qui reste à faire, sous les titres du document ═════════ */
    /** où en est une recherche : ce que tu as dit, sinon la case du document (☑) */
    const suivi = X.suivi = x => { const e = sx(x).et; return e === 'afaire' ? '' : e || (x.box === 2 ? 'fait' : ''); }, FAIT = /^(fait|oui|non)$/;
    X.suivre = (x, v) => { const et = v || (x.box === 2 ? 'afaire' : ''); X.poser(x, {...sx(x), et: et || undefined}, {follow: et}); };
    const vus = x => [...new Set((x.ou || []).map(a => B(a.b)?.u).filter(Boolean))].sort((a, b) => a - b), sesPages = x => { const P = vus(x); return P.length ? [wh(P[0]), ...P.slice(1).map(u => X.pageTxt(u))].join(', ') : ''; };
    /** « Lettre 2 », dans le détail : la lettre prête est à un clic */
    const lettreDe = x => { const n = /\blettre\s*(?:n°\s*)?(\d+)/i.exec(x.F.map(F => F.v).join(' '))?.[1]; return n ? D.all.find(y => y.s === 'lettre' && new RegExp(`^\\s*lettre\\s*(?:n°\\s*)?${n}(?!\\d)`, 'i').test(y.titre)) : null; };
    X.planHtml = L => {
        const ro = RO(), G = []; for (const x of L.filter(x => !x.dans).sort((a, b) => X.place(a) - X.place(b))) { const b = x.ou?.[0] && B(x.ou[0].b), h = b?.sect?.length ? b.sect.at(-1) : -1, g = G.find(z => z.h === h && z.v === !b) || (G.push({h, v: !b, t: b ? D.model.blocks[h]?.nom || D.model.blocks[h]?.text || T('Le début') : T('Dans l’ancienne version'), L: []}), G.at(-1)); g.L.push(x); }
        const tous = G.flatMap(g => g.L), n = tous.filter(x => FAIT.test(suivi(x))).length, peut = l => l.filter(x => X.reste(x)).length, enq = (l, k) => (ro || !peut(l) ? '' : `<button type="button" class="button ${k === '*' ? '' : 'secondary '}small" data-f="planenq" data-g="${k}">＋ ${esc(k === '*' ? T('Tout mettre dans une enquête ({n})', {n: nb(peut(l))}) : T('Dans l’enquête ({n})', {n: nb(peut(l))}))}</button>`);
        return `<div class="dlu-plan"><b>🧭 ${esc(T('À faire, à chercher'))}</b><small>${esc(T('dans l’ordre du document'))}</small><span data-z="nfait">${esc(T('{n} faites sur {t}', {n: nb(n), t: nb(tous.length)}))}</span></div>${G.map((g, i) => `<div class="dlu-l dlu-pl"><h4><span>${esc(court(g.t, 110))}</span>${enq(g.L, i)}</h4>${g.L.map(x => { const s = sx(x), e = suivi(x), le = lettreDe(x), d = x.F.filter(F => !/^(faire|q|quoi|type|preuve)$/.test(F.k) && F.v && fold(F.v) !== fold(titre(x)) && !(le && /^\s*lettre\s*\d+\s*$/i.test(F.v))).map(F => F.v).join(' · ');
            return `<div class="${FAIT.test(e) ? 'ok' : ''}"><div class="c"><input type="checkbox" data-fait="${x.no}" aria-label="${esc(titre(x))}"${FAIT.test(e) ? ' checked' : ''}${ro ? ' disabled' : ''}><div><h5>${esc(court(titre(x), 170))}</h5>${d ? `<small>${esc(court(d, 190))}</small>` : ''}${le || s.s === 'pris' ? `<div class="dlu-row">${le ? `<button type="button" class="dlu-p" data-go="${le.no}">✉️ ${esc(court(le.titre.split(/[.:]/)[0], 30))}</button>` : ''}${s.s === 'pris' ? `<small><b>✓ ${esc(X.ouDit(x))}</b></small>` : ''}</div>` : ''}</div></div><div class="a"><span class="pp">${esc(sesPages(x))}</span>${ro ? `<span class="pp">${esc(T(X.ETAT[e]))}</span>` : `<select data-rech="${x.no}" aria-label="${esc(T('Où en est cette recherche'))}">${Object.entries(X.ETAT).filter(([v]) => v !== 'afaire').map(([v, t]) => `<option value="${v}"${e === v ? ' selected' : ''}>${esc(T(t))}</option>`).join('')}</select>`}<button type="button" class="button secondary small" data-go="${x.no}">${esc(s.s === 'pris' ? T('Voir') : T('Vérifier'))}</button></div></div>`; }).join('')}</div>`).join('')}${peut(tous) && !ro ? `<div class="dlu-row">${enq(tous, '*')}<span class="muted">${esc(T('Chaque ligne y va avec sa page. ↶ reprend tout.'))}</span></div>` : ''}`;
    };
    /** cocher ne touche qu'à la ligne : la liste ne saute pas */
    function coche(x, el) {
        const e = suivi(x), row = el.closest('.dlu-l > div'); row?.classList.toggle('ok', FAIT.test(e)); const c = row?.querySelector('[data-fait]'), s = row?.querySelector('[data-rech]'); if (c) c.checked = FAIT.test(e); if (s) s.value = e;
        const z = $('suivi').querySelector('[data-z="nfait"]'), T0 = D.all.filter(x => !x.dans && X.TUI[2][3](x)); if (z) z.textContent = T('{n} faites sur {t}', {n: nb(T0.filter(x => FAIT.test(suivi(x))).length), t: nb(T0.length)});
    }
    X.coche = coche;
    F2.planenq = X.seul(async b => {
        const L = D.all.filter(x => !x.dans && X.TUI[2][3](x) && X.reste(x)).sort((a, b) => X.place(a) - X.place(b)), g = b?.dataset?.g, ici = g === '*' ? null : new Set([...(b.closest('.dlu-pl')?.querySelectorAll('[data-fait]') || [])].map(e => +e.dataset.fait)), Z = [];
        for (const x of L.filter(x => !ici || ici.has(x.no)).slice(0, 500)) { const s = sx(x), it = await X.itDe(x, s); if (!it) return; Z.push({x, s, it}); } if (!Z.length) return;
        const r = await X.envoyer(Z); X.dire(T('Dans l’enquête : {n}', {n: pl(r.taken.length, 'chose à faire', 'choses à faire')}), r.prev, r.made); if (r.refused?.length) toast(r.refused[0].error, 'error'); X.d3();
    });

    /* ═════════ une longue liste ═════════ */
    /** ce que ses titres annoncent (« 1 240 lignes »), comparé à ce que l'app a lu */
    function partiesHtml(x) {
        const P = x.parts || []; if (P.length < 2) return ''; const dit = P.filter(p => p[2]), mal = dit.filter(p => p[1] !== p[2]);
        return `<details class="dlu-adv"><summary>${esc(T('{n} sous ses titres', {n: pl(P.length, 'partie')}))}</summary>${dit.length ? `<p class="${mal.length ? 'dlu-al' : 'muted'}">${esc(mal.length ? T('Le document annonce combien elles ont de lignes : {n} sur {t} tombent juste. Regarde les autres.', {n: nb(dit.length - mal.length), t: nb(dit.length)}) : T('Le document annonce combien elles ont de lignes : {n} sur {t} tombent juste.', {n: nb(dit.length), t: nb(dit.length)}))}</p>` : ''}<ul class="dlu-pt">${P.slice(0, 200).map(([t, n, a]) => `<li${a && a !== n ? ' class="ko"' : ''}><span>${esc(t)}</span> <b>${nb(n)}</b>${a ? ` <small>${esc(a === n ? '✓' : T('annoncé : {n}', {n: nb(a)}))}</small>` : ''}</li>`).join('')}</ul></details>`;
    }

    /* ═════════ dans la carte ═════════ */
    Object.assign(X, {cles, nomsDe, nomFait, ficheIci, etatFait: etat, quelquun: (x, s, f, z, k) => (NOMMENT.test(f.ty) ? quelquun(x, s, f, z, k) : null)});
    X.plusHtml = (x, s, k) => (x.fant ? '' : x.s === 'piste' ? coteHtml(x) : x.s === 'releve' ? partiesHtml(x) : x.s === 'gens' ? X.ecritsHtml(x, s, k) + faitsHtml(x, s, k) : x.s === 'menage' ? menageHtml(x, s, k) : x.s === 'essai' ? essaiHtml(x, s) : x.s === 'tableau' ? tableauHtml(x) : '');
    /** ce que tu as coché et corrigé sur ces cartes ; seul ce qui diffère du document est gardé */
    X.lireF = (el, x, s) => {
        const vide = o => (Object.keys(o).length ? o : undefined), pris = (e, av) => (e.value !== e.dataset.d ? e.value : av?.p === e.value ? av.p : undefined);
        if (el.querySelector('[data-fa]')) { const C = cles(x), fa = {}; x.faits.forEach((f, i) => { const c = C[i], g = a => el.querySelector(`[data-${a}="${c}"]`), av = s.fa?.[c], z = {}, v = g('fv'), l = g('fl'), p = g('fp'), n = g('fn'), q = g('fc'); if (!g('fa').checked) z.no = 1; if (v && v.value !== f.v) z.v = v.value; if (l && l.value !== (f.lieu?.v || '')) z.l = l.value; if (p) { const w = pris(p, av); if (w && w !== 'autre') z.p = w; if (z.p === 'choisie') z.pp = av?.pp; } else if (av?.p) { z.p = av.p; z.pp = av.pp; } if (n && (av?.n !== undefined || n.value !== n.defaultValue)) z.n = n.value; else if (!n && av?.n !== undefined) z.n = av.n; if (q ? q.value !== 'fiche' : av?.c) z.c = q ? q.value : av.c; /* la question n’est pas encore affichée (sa fiche se charge) : la réponse déjà donnée reste */ if (vide(z)) fa[c] = z; }); s.fa = vide(fa); }
        const nf = el.querySelector('[data-nf]'); if (nf) s.nf = nf.value !== nf.defaultValue || s.nf !== undefined ? nf.value.trim() : undefined; if (el.querySelector('[data-k="rel"]') && s.rel === x.lien) s.rel = undefined;
        if (el.querySelector('[data-mb]')) { const mb = {}; el.querySelectorAll('[data-mb]').forEach(e => { const i = e.dataset.mb, p = el.querySelector(`[data-mp="${i}"]`), av = s.mb?.[i], z = {}; if (!e.checked) z.no = 1; const w = pris(p, av); if (w && w !== 'autre') z.p = w; if (z.p === 'choisie') z.pp = av?.pp; if (vide(z)) mb[i] = z; }); s.mb = vide(mb); }
        if (el.querySelector('[data-ec]')) { const L = [...el.querySelectorAll('[data-ec]:not(:checked)')].map(e => e.dataset.ec); s.ec = L.length ? L : undefined; }
        if (el.querySelector('[data-es]')) { const L = [...el.querySelectorAll('[data-es]:not(:checked)')].map(e => +e.dataset.es); s.es = L.length ? L : undefined; }
    };
    const refaire = x => X.apres(() => { if (cur() === x) X.rafraichir(); });
    const choisir1 = async titre0 => { const p = await X.picker({title: titre0}); return p?.id ? {id: Number(p.id), name: p.title || p.name || p.label || ''} : null; };
    const bind0 = X.bind; X.bind = root => {
        bind0(root);
        root.addEventListener('click', e => { const b = e.target.closest?.('[data-par]'), x = b && cur(); if (!x) return; const c = [...D.gens.values()].flat().filter(Boolean).find(z => String(z.id) === b.dataset.par), s = X.lireCarte(x); if (!c) return; poseParent(x, s, {id: Number(c.id), name: c.name}); X.poser(x, s, {}); X.carte(); });
        root.addEventListener('change', async e => {
            const t = e.target, d = t.dataset; if (d.fait !== undefined || d.rech !== undefined) { const y = D.all[+(d.fait ?? d.rech)]; if (y && !RO()) { if (d.fait !== undefined) X.suivre(y, t.checked ? 'fait' : ''); X.coche(y, t); } return; }
            const x = cur(); if (!x || RO() || !t.closest?.('[data-z="carte"]')) return;
            if (d.sf !== undefined) { if (!t.value) return; const v = t.value, s = X.lireCarte(x); if (v === 'neuve') { s.fiche = 'neuve'; s.person = undefined; } else if (v === 'autre') { const c = await choisir1(T('Choisir la fiche')); if (cur() !== x) return; if (c) { s.fiche = 'lien'; s.person = c; } } else if (v[0] === 'c') { const c = [...D.gens.values()].flat().filter(Boolean).find(z => String(z.id) === v.slice(1)); if (c) { s.fiche = 'lien'; s.person = {id: Number(c.id), name: c.name}; } } X.poser(x, s, {}); return X.carte(); }
            if ((d.fp !== undefined || d.mp !== undefined) && t.value === 'autre') { const c = await choisir1(T('Choisir la fiche')); if (cur() !== x) return; const s = X.lireCarte(x), o = d.fp !== undefined ? s.fa ||= {} : s.mb ||= {}, i = d.fp ?? d.mp; if (c) o[i] = {...(o[i] || {}), p: 'choisie', pp: c}; X.poser(x, s, {}); return X.carte(); }
            if (['fa', 'fv', 'fl', 'fp', 'fn', 'fc', 'nf', 'mb', 'mp', 'es'].some(k => d[k] !== undefined) || d.k === 'rel' || d.k === 'fam') { X.poser(x, X.lireCarte(x), {}); if (d.es === undefined && d.mb === undefined && d.fa === undefined) refaire(x); }
        });
    };
    /** les tableaux de la liste, gardés tels quels dans l'enquête d'un seul geste */
    X.lotHtml = () => { const n = D.list.filter(x => x.s === 'tableau' && X.reste(x) && dest(x) === 'tableau').length; return D.q === 'tableau' && n > 1 && !RO() ? `<button type="button" class="button secondary small" data-f="lottab">▦ ${esc(T('Garder les {n} tableaux tels quels dans l’enquête', {n: nb(n)}))}</button>` : ''; };
    F2.lottab = X.seul(async () => { const Z = []; for (const x of D.list.filter(x => x.s === 'tableau' && X.reste(x) && dest(x) === 'tableau').slice(0, 120)) { const s = sx(x), it = await X.itDe(x, s); if (!it) return; Z.push({x, s, it}); } if (!Z.length) return; const r = await X.envoyer(Z); X.dire(T('Tableaux gardés dans l’enquête : {n}', {n: nb(r.taken.length)}), r.prev, r.made); if (r.refused?.length) toast(r.refused[0].error, 'error'); X.d2(); });
})();
