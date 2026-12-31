/* LCNDA — 📄 « Un document » : ce qui range pour de vrai, et tous les gestes. Une info vérifiée part à lib/document_lu.php (dlu_write take),
 * qui la range par lib/ranger_dest.php (la fiche, l'enquête, un dossier de personnes, l'histoire de la commune, un courrier, une référence)
 * et garde un reçu : « ✕ Retirer » et « ↶ Annuler » défont exactement ce qui avait été écrit. On demande toujours la fiche quand l'info
 * parle de quelqu'un d'autre ; une fiche du même nom est montrée, jamais choisie à ta place.
 * Dans l'exemple inventé (D.demo), rien ne part au serveur. Voir heritage-document-lu.js (l'état) et -b.js (l'écran). */
(function () {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT, X = ext.documentLu, {A, UI, M, T, esc, RO, api, post, nb, pl, de, court, D, sx, B, wh, $, toast, lead, dest, titre, val, ETAT, DEG, TUI} = X;
    const fold = s => M().fold(s), cur = X.cur, DP = () => ext.dossiersPersonnes, redess = () => (D.home ? X.home() : X.draw());
    /** « ↶ Annuler » vaut pour le document où tu l'as fait : si tu en as ouvert un autre, rien n'y est touché, et on te dit lequel rouvrir */
    const undoToast = (m, undo) => { const doc = D.doc; return A().undoToast ? A().undoToast(m, {undo: async () => { if (D.doc !== doc && (D.demo || D.doc?.id !== doc?.id)) throw new Error(T('rouvre d’abord « {n} ».', {n: court(doc?.title, 60)})); await undo(); }}) : toast(m); };
    let busy = false; const seul = f => async (...a) => { if (busy) return; busy = true; X.root?.classList.add('is-busy'); try { return await f(...a); } catch (e) { toast(e.message, 'error'); } finally { busy = false; X.root?.classList.remove('is-busy'); } };
    const V = (x, s, k) => { const i = x.F.findIndex(F => F.k === k); return i < 0 ? '' : String(val(x, x.F[i], i, s) ?? '').trim(); };

    /* ═════════ noms ═════════ */
    const PART = /^(de|du|des|d|la|le|les|van|von|der|den|di|da|del|della|dos)$/i, CIV = /^(monsieur|madame|mademoiselle|mr|mme|mlle|m\.|veuve|vve|sieur|dame)\s+/i;
    /** « Martin Durand » → prénom, nom ; à toi de corriger dans la carte */
    function couper(n) {
        const w = String(n || '').split(/[,(]/)[0].replace(/\s+/g, ' ').trim().replace(CIV, '').split(' ').filter(Boolean); if (!w.length) return ['', ''];
        const caps = w.map(z => /^\p{Lu}[\p{Lu}’'-]+$/u.test(z)); if (caps.some(Boolean) && !caps.every(Boolean)) return [w.filter((_, i) => !caps[i]).join(' '), w.filter((_, i) => caps[i]).join(' ')];
        if (w.length === 1) return caps[0] ? ['', w[0]] : [w[0], '']; const p = w.findIndex((z, i) => i > 0 && PART.test(z)); return p > 0 ? [w.slice(0, p).join(' '), w.slice(p).join(' ')] : [w.slice(0, -1).join(' '), w.at(-1)];
    }
    const memeNom = (a, b) => M().memeNom(a, b);
    const prenomNom = (x, s) => (x.F[0]?.k === 'prenom' ? [V(x, s, 'prenom'), V(x, s, 'nom')] : (([f, l]) => [s.first ?? f, s.last ?? l])(couper(titre(x, s))));
    const annees = t => (String(t || '').match(/\b1[0-9]{3}\b|\b20[0-9]{2}\b/g) || []).map(Number);
    /** peut-être vivante : une date de moins de 100 ans dans la phrase, et rien qui dise qu'elle est morte */
    const vivant = x => { const y = annees(X.phraseDe(x)); return y.length && Math.max(...y) > new Date().getFullYear() - 100 && !x.F.some(F => { const m = /^(mort|deces)/.test(fold(F.nom || '')) ? M().vie(F.v) : {}; return m.date || m.place || m.text; }) && !x.faits?.some(f => f.ty === 'mort'); };

    /* ═════════ de qui parle une info, et sur quelle fiche elle va ═════════ */
    /** la règle est dans app-document-lu-core.js (quiDe) ; « C’est Étienne Mazaud » (s.lead) : c'est toi qui l'as dit, et le même « Étienne » plus loin est lui aussi (D.moi) */
    const QUI = new WeakMap(); X.quide = x => { const n = lead(), k = QUI.get(x); if (k && k.n === n && k.raw === D.raw) return k.q; const q = M().quiDe(x, n, D.raw?.formes || []); QUI.set(x, {n, raw: D.raw, q}); return q; };
    const sujet = x => { const s = sx(x); if (s.lead) return {lead: true}; if (s.nomme) return {nom: s.nomme}; const q = X.quide(x); return q.nom && !q.pas && D.moi?.has(fold(q.nom)) ? {lead: true} : q; };
    function cible(x, s = sx(x)) {
        if (s.person?.id || s.person?.neuf) return s.person; const q = sujet(x);
        if (q.lead) return Number(D.doc.person_id) ? {id: Number(D.doc.person_id), name: D.doc.person?.name || lead()} : D.leadNeuf || (D.demo ? {id: -1, name: lead() || T('Étienne Mazaud')} : null);
        return (q.nom && D.quis?.get(fold(q.nom))) || (D.demo && q.nom ? {id: -2, name: q.nom} : null);
    }
    const nomCible = c => (c?.neuf ? [c.first, c.last].filter(Boolean).join(' ') : c?.name) || '';
    /** les fiches qui portent ce nom (demandées une fois ; montrées, jamais choisies toutes seules) */
    function candidats(nom, year = 0) {
        const k = fold(nom); if (!k || D.demo || RO()) return []; const h = D.gens.get(k); if (Array.isArray(h)) return h; if (h) return null; D.gens.set(k, 'wait'); const [first, last] = couper(nom), doc = D.doc;
        api('dlu_people', {names: JSON.stringify([{first, last, year}])}).then(r => { if (D.doc !== doc) return; D.gens.set(k, r.people?.[0] || []); X.apres(rafraichir); }).catch(() => { D.gens.set(k, []); }); return null;
    }
    const lien = c => `${c.name}${c.years ? ` (${c.years})` : ''}`;
    /** la fiche déjà dans l'app : ses événements, ses conjoints, ses enfants */
    function ficheDe(id) {
        if (!(id > 0)) return null; const h = D.fiches.get(id); if (h && h !== 'wait') return h; if (h) return null; D.fiches.set(id, 'wait'); const doc = D.doc;
        api('dlu_fiche', {id}).then(r => { if (D.doc !== doc) return; D.fiches.set(id, r); X.apres(rafraichir); }).catch(() => { D.fiches.set(id, {person: null, events: [], names: [], spouses: [], kids: []}); }); return null;
    }
    /** la même, attendue : avant d'écrire, pour ne pas créer une fiche qui existe déjà */
    const chargerFiche = async id => { const h = D.fiches.get(id); if (h && h !== 'wait') return h; const r = await api('dlu_fiche', {id}); D.fiches.set(id, r); return r; };
    const oublierFiche = id => { D.fiches.delete(id); D.checks.clear(); };
    /** la carte à l'écran a appris quelque chose : la redessiner sans perdre ce que tu tapes */
    function rafraichir() {
        if (D.step === 1) return X.safiche(); if (D.step !== 2 || !cur() || D.pass || RO()) return; const el = $('carte');
        if (el.querySelector('[data-k="dest"]')) D.st[cur().key] = {...sx(cur()), ...lireCarte(cur())}; X.sansPerdre(el, X.carte);
    }

    /* ═════════ le lieu, écrit dans le document ═════════ */
    const MOT = '\\p{Lu}[\\p{L}’\'-]*(?:(?:[ -](?:sur|sous|en|lès|les|le|la|de|du|des|d’|l’))*[ -]\\p{Lu}[\\p{L}’\'-]*)*', L1 = new RegExp(`(?:commune|paroisse|ville|mairie|bourg|village) (?:de |du |des |d’|d')(${MOT})`, 'gu'), L2 = new RegExp(`(?:^|[\\s,(])(?:à|au|aux)\\s+(${MOT})`, 'gu');
    const PASLIEU = /^(monsieur|madame|mademoiselle|messieurs|ma[iî]tre|me|mme|mlle|veuve|sieur|dame|dieu|no[eë]l|p[aâ]ques|pentec[oô]te|toussaint|archives?|[eé]tat|roi|reine|empereur|maire|conseil|pr[eé]fet|tribunal|[eé]glise|registres?|actes?|nord|sud|est|ouest|bureau|notaire)(?![\p{L}-])/iu;
    /** les lieux de la phrase, dans l'ordre (un « peut-être à … » n'est pas pris : le document ne l'affirme pas) ; .sur : celui de l'info, quand il n'y a pas de doute */
    const lieuxDe = x => {
        // « aux Lacombe » : une famille ; le nom que la carte a trouvé n'est jamais pris aussi pour un lieu
        const lui = new Set((x.s === 'fam' ? [...(x.noms || []), ...x.F.filter(F => F.k === 'qui').map(F => F.v)] : []).map(fold)), fams = new Set(X.noms().map(fold)), gens = m => lui.has(fold(m[1])) || /^\W*aux?\s/iu.test(m[0]) && fams.has(fold(m[1]));
        for (const F of x.F) {
            if (!/^(source|valeur|ev|phrase|qui)$/.test(F.k)) continue; const t = String(F.v || ''); if (/peut-être|sans doute|probablement|semble|si la|si le/i.test(t)) continue; const P = M().names(t);
            const L = []; for (const R of [L1, L2]) for (const m of t.matchAll(R)) { const i = m.index + m[0].length - m[1].length; if (m[1].length > 2 && !PASLIEU.test(m[1]) && !gens(m) && !P.some(n => i < n.j && i + m[1].length > n.i)) L.push({n: m[1].trim(), i, d: m.index}); } // « à Pierre Durand » est quelqu'un, pas un lieu
            if (!L.length) continue; const vus = new Set(), U = L.sort((a, b) => a.i - b.i).filter(z => !vus.has(fold(z.n)) && vus.add(fold(z.n))), J = U.length > 1 ? M().dates(t).map(d => d.j) : [];
            return Object.assign(U.map(z => z.n), {sur: (U.length > 1 ? U.find(z => J.some(j => j <= z.d && /^[\s,]*$/.test(t.slice(j, z.d))))?.n : U[0].n) || ''});
        }
        return Object.assign([], {sur: ''});
    };
    /** « 14 mars 1831, à Valombre » → Valombre. Deux lieux dans la phrase : celui écrit juste après la date, sinon c'est à toi de choisir. */
    const lieuDe = x => lieuxDe(x).sur;
    const typeOf = x => M().TYPES.find(z => z[0] === x.ty) || null, AVEC_LIEU = ['info', 'evt', 'acte'];
    /** le type d'événement proposé : celui du mot écrit (décès, mariage…) ; « métier » et « domicile » seulement quand c'est un fait de sa fiche */
    const UNIQUE = /^(BIRT|CHR|BAPM|DEAT|BURI|CREM|MARR)$/, tagDe = (x, s) => { if (s.type) return ''; const t = typeOf(x)?.[4] || ''; if (x.s === 'date' && t === 'OCCU' || t === 'EVEN') return ''; if (!UNIQUE.test(t)) return t; const q = sujet(x); return M().sien(x, q.lead ? lead() : q.nom || '', D.raw?.formes || []) ? t : ''; }; // l'acte où il est témoin, parrain ou oncle n'est pas sa naissance
    const types = () => (A().state?.bootstrap?.eventTypes || []).filter(t => Number(t.is_active ?? 1) !== 0 && !Number(t.is_artistic));
    const typeChoisi = (x, s, k) => { const L = types(), t = Number(s.type) ? L.find(z => Number(z.id) === Number(s.type)) : null; if (t) return t; const g = tagDe(x, s); return g ? typeTag(g) : null; };
    const typeTag = g => types().filter(z => String(z.gedcom_tag || '').toUpperCase() === g).sort((a, b) => (b.scope === 'person') - (a.scope === 'person') || a.id - b.id)[0] || null;

    /* ═════════ la carte : les gens cités, la fiche, l'enquête, les dossiers ═════════ */
    /** une fiche porte déjà ce nom : c'est à toi de dire, rien ne part avant ta réponse */
    X.memeHtml = L => `<div class="w dlu-al" data-z="meme"><b>${esc(T(L.length > 1 ? 'Des fiches portent déjà ce nom. Est-ce la même personne ?' : 'Une fiche porte déjà ce nom. Est-ce la même personne ?'))}</b><div class="dlu-row">${L.slice(0, 5).map(c => `<button type="button" class="button secondary small" data-cand="${c.id}">👤 ${esc(lien(c))}</button>`).join('')}<button type="button" class="button secondary small" data-f="autrepers">＋ ${esc(T('Non, nouvelle fiche'))}</button></div></div>`;
    /** la recherche des fiches du même nom est finie (sinon la question n'aurait pas eu le temps de s'afficher) */
    X.gensPrets = async (x, s) => { const k = dest(x, s); if (x.s !== 'gens' || s.fiche || k !== 'dossier' && k !== 'lien' || D.demo) return; for (let i = 0; i < 80 && [...D.gens.values()].includes('wait'); i++) await new Promise(r => setTimeout(r, 60)); };
    X.gensHtml = (x, s, k) => {
        if (k !== 'dossier') return ''; const nom = titre(x, s), L = candidats(nom, annees(x.F.find(F => /^(ne|nee|naiss)/.test(fold(F.nom || '')))?.v)[0] || 0) || [], f = s.fiche || (L.length ? '' : 'neuve'), [a, b] = prenomNom(x, s), viv = vivant(x);
        return `<label>${esc(T('De ta famille ?'))}<select data-k="fam">${[['', 'Je ne sais pas'], ['non', 'Non'], ['oui', 'Oui']].map(([v, t]) => `<option value="${v}"${(s.fam || '') === v ? ' selected' : ''}>${esc(T(t))}</option>`).join('')}</select></label><label>${esc(T('Sa fiche'))}<select data-k="fiche">${[...(f ? [] : [['', 'Choisis…']]), ['neuve', '＋ Nouvelle fiche'], ['lien', 'Relier à une fiche existante'], ['nom', 'Aucune, juste son nom']].map(([v, t]) => `<option value="${v}"${f === v ? ' selected' : ''}>${esc(T(t))}</option>`).join('')}</select></label>
${f === 'neuve' && x.F[0]?.k !== 'prenom' ? `<label>${esc(T('Prénom de la fiche'))}<input type="text" data-k="first" value="${esc(a)}" autocomplete="off"></label><label>${esc(T('Nom de la fiche'))}<input type="text" data-k="last" value="${esc(b)}" autocomplete="off"></label>` : ''}
${f ? '' : X.memeHtml(L)}
${f === 'lien' ? `<div class="w dlu-cible">${s.person?.id ? `<span class="dlu-pris">👤 ${esc(s.person.name)}</span><button type="button" class="button secondary small" data-f="fiche">${esc(T('Changer'))}</button>` : `<b>${esc(T('Quelle fiche ?'))}</b> ${L.slice(0, 6).map(c => `<button type="button" class="button secondary small" data-cand="${c.id}">${esc(lien(c))}</button>`).join(' ')}<button type="button" class="button secondary small" data-f="fiche">${esc(T('Choisir une fiche…'))}</button>`}</div>` : ''}
${f === 'neuve' && viv ? `<label class="w dlu-ck"><input type="checkbox" data-k="viv"${s.viv === 'non' ? '' : ' checked'}> <span>${esc(T('Peut-être vivante : cachée aux invités'))}<small>${esc(T('Le document donne une date récente.'))}</small></span></label>` : ''}`;
    };
    /** où ça va, sous la carte ; la question « De qui parle-t-elle ? » (qui) est posée plus haut, sous la phrase : ici, rien en double */
    X.cibleHtml = (x, s, k, qui = X.quiHtml(x, s, k)) => {
        if (k === 'lien') return X.lienOu(x, s); const g = X.grp(k), dit = (s.lead || s.nomme || s.person) && (z => z.il || z.repere)(X.quide(x));
        if (g === 'Sa fiche') {
            const c = cible(x, s), q = sujet(x), nom = q.nom || '', type = typeChoisi(x, s, k), fam = type?.scope === 'family' && /MARR/.test(type.gedcom_tag || ''); let h;
            if (c) h = `<b>${esc(T('Sur la fiche de'))}</b> <span class="dlu-pris">👤 ${esc(nomCible(c))}${c.neuf ? ` <small>${esc(T('nouvelle fiche'))}</small>` : ''}</span>${D.demo ? '' : `<button type="button" class="button secondary small" data-f="fiche">${esc(T('Changer'))}</button>`}${dit ? `<button type="button" class="button secondary small" data-f="requi">↶ ${esc(T('Autre réponse'))}</button>` : ''}`;
            else {
                const kids = nom && Number(D.doc.person_id) ? (ficheDe(Number(D.doc.person_id))?.kids || []).filter(z => fold(z.first) === fold(couper(nom)[0])) : [], L = [...kids, ...(candidats(nom || (q.lead ? lead() : '')) || []).filter(z => !kids.some(y => y.id === z.id))];
                h = `<b>${esc(nom ? T('Cette info parle de « {n} ». Sur quelle fiche ?', {n: nom}) : T('Sur quelle fiche ?'))}</b> ${!q.lead && lead() ? `<button type="button" class="button secondary small" data-f="moi">👤 ${esc(T(q.pas ? 'En fait, c’est {n}' : 'C’est {n}', {n: lead()}))}</button> ` : ''}${L.filter(z => q.lead || Number(z.id) !== Number(D.doc.person_id)).slice(0, 6).map(z => `<button type="button" class="button secondary small" data-cand="${z.id}">${esc(lien(z))}</button>`).join(' ')}<button type="button" class="button secondary small" data-f="fiche">${esc(T('Choisir une fiche…'))}</button><button type="button" class="button secondary small" data-f="neuve">＋ ${esc(T('Nouvelle fiche'))}</button>${dit ? `<button type="button" class="button secondary small" data-f="requi">↶ ${esc(T('Autre réponse'))}</button>` : ''}`;
            }
            let plus = ''; if (AVEC_LIEU.includes(k)) {
                const opt = `<option value="">${esc(type && !s.type ? T(type.label) : k === 'info' ? T('Une info') : k === 'acte' ? T('Un acte') : T('Autre événement'))}</option>${types().map(t => `<option value="${t.id}"${Number(s.type) === Number(t.id) ? ' selected' : ''}>${esc(T(t.label))}</option>`).join('')}`;
                const sp = fam && c?.id > 0 ? ficheDe(c.id)?.spouses || [] : [], autre = fam ? conjoint(x, c) : '', ld = lieuxDe(x);
                plus = `<div class="dlu-ch"><label>${esc(T('Quel événement'))}<select data-k="type">${opt}</select></label><label>${esc(T('Lieu'))}<input type="text" data-k="lieu" value="${esc(s.lieu ?? lieuDe(x))}" placeholder="${esc(ld.length > 1 ? T('Lequel ?') : T('Pas écrit'))}" autocomplete="off"></label>${ld.length > 1 ? `<div class="w dlu-row dlu-lx"><span>${esc(T('Lieux écrits dans la phrase :'))}</span>${ld.slice(0, 5).map(n => `<button type="button" class="button secondary small" data-f="celieu" data-lieu="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}${fam && !D.demo ? `<label class="w">${esc(T('Avec'))}<select data-k="avec">${sp.map(z => `<option value="${z.id}"${(s.avec ? String(s.avec) === String(z.id) : sp.length === 1 || memeNom(z.name, autre)) ? ' selected' : ''}>${esc(z.name)}</option>`).join('')}${autre && !sp.some(z => memeNom(z.name, autre)) ? `<option value="neuf"${s.avec === 'neuf' ? ' selected' : ''}>＋ ${esc(T('Nouvelle fiche : {n}', {n: autre}))}</option>` : ''}<option value="autre"${s.avec === 'autre' || s.avecP ? ' selected' : ''}>${esc(s.avecP ? s.avecP.name : T('Choisir une fiche…'))}</option><option value="non"${s.avec === 'non' || !s.avec && !sp.length ? ' selected' : ''}>${esc(T('Je ne sais pas'))}</option></select></label>` : ''}</div>`;
            }
            return `${qui ? '' : `<div class="dlu-cible">${h}</div>`}${plus}`;
        }
        if (g === 'L’enquête') return `<div class="dlu-cible">${D.doc.investigation || D.demo ? `<b>${esc(T('Dans l’enquête'))}</b> <span class="dlu-pris">🕵️ ${esc(D.doc.investigation?.title || D.enq)}</span>` : D.sansEnq && Number(D.doc.person_id) ? `<b>${esc(T('Dans le journal de recherche de'))}</b> <span class="dlu-pris">👤 ${esc(D.doc.person?.name || lead())}</span>` : `<b>${esc(T('Aucune enquête choisie'))}</b>`}${D.demo ? '' : `<button type="button" class="button secondary small" data-f="enq">${esc(D.doc.investigation ? T('Changer') : T('Choisir une enquête'))}</button>`}</div>`;
        if (k === 'dossier') { if (!D.arbre) { X.chargerDos().then(() => X.apres(() => { if (cur() === x) rafraichir(); })); return ''; } if ((s.fiche || 'neuve') === 'nom') return `<p class="muted">${esc(T('Son nom ira dans « Noms cités », sans fiche.'))}</p>`; const ids = X.dosDe(x, s); return `<div>${X.dosVus(ids).map(([f, n]) => `<label class="dlu-ck" style="margin-inline-start:${Math.min(n, 6) * 16}px"><input type="checkbox" data-dd="${f.id}"${ids.includes(f.id) ? ' checked' : ''}> 📁 ${esc(f.name)}${f.id ? '' : ` <small class="muted">${esc(T('nouveau'))}</small>`}</label>`).join('')}${D.newd === 'carte' ? X.neufHtml('carte') : `<div class="dlu-row"><button type="button" class="button secondary small" data-f="sousdos">＋ ${esc(T('Sous-dossier'))}</button>${D.demo ? '' : `<button type="button" class="button secondary small" data-f="dosautre">📁 ${esc(T('Un autre dossier…'))}</button>`}</div>`}</div>`; }
        if (k === 'lieu') return `<div class="dlu-ch"><label class="w">${esc(T('Commune'))}<input type="text" data-k="com" value="${esc(s.com ?? D.com ?? '')}" placeholder="${esc(T('Le nom de la commune'))}" autocomplete="off"></label></div>${D.demo ? '' : `<div class="dlu-row"><button type="button" class="button secondary small" data-f="commune">${esc(T('Choisir dans mes lieux…'))}</button></div>`}`;
        return '';
    };
    /** où ira l'info, en deux mots, sous le bouton : ce qu'on valide reste écrit à l'écran même quand la carte est haute */
    X.vers = (x, s, k) => {
        if (k === 'recueil') return ''; if (k === 'menage') return '→ 🏠 ' + T('Recensements'); if (k === 'lien') return '→ 👪 ' + X.lienDit(x, s); const g = X.grp(k); if (g === 'Sa fiche') { const c = cible(x, s); return c ? '→ ' + nomCible(c) : ''; }
        if (g === 'L’enquête') return D.doc.investigation || D.demo ? '→ 🕵️ ' + (D.doc.investigation?.title || D.enq) : ''; if (k !== 'dossier') return ''; return (s.fiche || 'neuve') === 'nom' ? '→ ' + T('Noms cités') : D.arbre ? '→ 📁 ' + X.dosDe(x, s).map(X.chemin).join(', ') : '';
    };
    /** l'autre nom d'un mariage, tel qu'il est écrit */
    const conjoint = (x, c) => { const moi = nomCible(c) || lead(), Q = x.F.filter(F => F.k === 'qui').map(F => F.v).filter(q => !memeNom(q, moi)); if (Q[0]) return Q[0]; const m = /\bavec\s+(\p{Lu}[\p{L}’'-]+(?:\s+(?:de|du|des|la|le|d’)?\s*\p{Lu}[\p{L}’'-]+)*)/u.exec(x.F.map(F => F.v).join(' ')); return m && !memeNom(m[1], moi) ? m[1] : ''; };
    /** « Déjà sur sa fiche », « Sa fiche dit autre chose » : comparé par le serveur, avec la règle qui servira à ranger */
    X.deja2 = x => {
        const s = sx(x), k = dest(x); if (s.s === 'pris' || !['info', 'evt', 'acte', 'nom'].includes(k)) return null; if (D.demo) return baseDemo(x); const c = cible(x, s); if (!(c?.id > 0)) return null;
        if (k === 'nom') { const f = ficheDe(c.id), n = fold(titre(x, s)); return f && [...(f.names || []), f.person?.name, f.person?.last].some(z => z && (fold(z) === n || fold(z).split(' ').at(-1) === n)) ? {k: 'pareil', t: titre(x, s)} : null; }
        const type = typeChoisi(x, s, k); if (!type) return null; if (/OCCU/.test(type.gedcom_tag || '')) { const o = ficheDe(c.id)?.person?.occupation; return o ? {k: 'plus', t: o} : null; }
        return verifie(c.id, type, V(x, s, 'date'), String(s.lieu ?? lieuDe(x)).trim(), Number(s.avec) || 0);
    };
    /** ce que la fiche id dit déjà de cet événement (type : une ligne des types, ou son code) → {k: pareil|complete|autre, t : ce qu'elle dit, d : ce que dit le document} | null */
    const verifie = X.verifie = (id, type, date, place, avec = 0) => {
        if (typeof type === 'string') type = typeTag(type); if (!type) return null; const key = [id, type.id, date, place, avec || ''].join('|'), r = D.checks.get(key);
        if (r === undefined) { D.checks.set(key, null); const doc = D.doc; api('dlu_check', {id, type_id: type.id, date, place, related: avec}).then(z => { if (D.doc === doc) { D.checks.set(key, z); if (z.state !== 'new') X.apres(rafraichir); } }).catch(() => {}); return null; }
        return r && r.state !== 'new' ? {k: {same: 'pareil', fill: 'complete', other: 'autre'}[r.state], t: r.says, d: r.doc} : null;
    };
    function baseDemo(x) { // l'exemple : ce que la fiche inventée sait déjà
        const f = window.LCNDA_DOC_FICHE; if (!f || !D.demo || x.s === 'corr' || !/^(mort|mariage|naissance|metier)$/.test(x.ty || '')) return null; const l = x.ty === 'metier' ? (x.s === 'fait' ? f['fait|metier'] : null) : !sujet(x).lead ? null : f[x.ty]; if (!l) return null;
        const F = x.F.find(F => F.k === 'date') || x.F[0]; if (x.ty === 'metier') return {k: 'plus', t: l[0]}; const iso = d => M().dates(d)[0]?.iso, a = iso(l[0]), b = iso(F.v); return !b ? null : a === b ? {k: 'pareil', t: l[0]} : {k: 'autre', t: l[0], d: F.v};
    }

    /* ═════════ les dossiers de personnes de l'app ═════════ */
    X.dosNom = () => { const id = Number(D.doc?.folder_id) || 0, f = id && (D.arbre || []).find(z => z.id === id); if (f) return (f.path || [f.name]).join(' › '); const n = lead(); return n ? T('Autour de {p}', {p: n}) : D.demo ? T('Les gens de ce document') : T('Les gens de « {t} »', {t: court(D.doc?.title, 40)}); };
    X.chargerDos = async (force = false) => {
        if (D.demo) { if (!D.arbre) { D.arbre = [{id: 1, parent: 0, name: X.dosNom()}]; D.doc.folder_id = 1; } D.arbre.forEach(f => { const p = []; let z = f, g = 0; while (z && g++ < 30) { p.unshift(z.name); z = D.arbre.find(y => y.id === z.parent); } f.path = p; }); return; }
        const doc = D.doc; if (D.arbre && !force && D.step !== 4) return; let L = []; try { L = DP() ? await DP().tree() : []; } catch (_) { L = []; } if (D.doc !== doc) return; D.arbre = L.map(f => ({...f, id: Number(f.id), parent: Number(f.parent) || 0})); if (doc.folder_id && !D.arbre.some(f => f.id === Number(doc.folder_id))) doc.folder_id = 0;
    };
    X.chemin = id => { const f = (D.arbre || []).find(z => z.id === Number(id)); return f ? (f.path || [f.name]).join(' › ') : X.dosNom(); };
    X.dosDe = (x, s = sx(x)) => { const l = (s.s === 'pris' && s.it?.folders?.length ? s.it.folders : s.dos || []).map(Number).filter(id => !id || !D.arbre || D.arbre.some(f => f.id === id)); return l.length ? l : [Number(D.doc.folder_id) || 0]; };
    /** les dossiers montrés sur la carte : celui du document et ses sous-dossiers, et ceux que tu as cochés */
    X.dosVus = ids => { const L = D.arbre || [], root = Number(D.doc.folder_id) || 0, out = [], seen = new Set(), go = (f, n) => { if (seen.has(f.id) || n > 40) return; seen.add(f.id); out.push([f, n]); L.filter(z => z.parent === f.id).forEach(z => go(z, n + 1)); }, r = L.find(f => f.id === root); if (r) go(r, 0); else out.push([{id: 0, name: X.dosNom()}, 0]); ids.filter(id => id && !seen.has(id)).forEach(id => { const f = L.find(z => z.id === id); if (f) { seen.add(id); out.push([{...f, name: (f.path || [f.name]).join(' › ')}, 0]); } }); return out.slice(0, 200); };
    X.neufHtml = id => `<div class="dlu-new" data-new="${id}"><input type="text" placeholder="${esc(T('Nom du dossier'))}" aria-label="${esc(T('Nom du dossier'))}" maxlength="80"><button type="button" class="button small" data-f="newok">${esc(T('Créer'))}</button><button type="button" class="button secondary small" data-f="newno">${esc(T('Annuler'))}</button></div>`;
    /** créer un dossier (l'exemple : en mémoire) → son id */
    async function creerDos(nom, parent) { nom = String(nom).trim().slice(0, 80); if (D.demo) { await X.chargerDos(); const id = Math.max(0, ...D.arbre.map(f => f.id)) + 1; D.arbre.push({id, parent, name: nom}); await X.chargerDos(); return id; } if (!DP()) throw new Error(T('Les dossiers de personnes ne sont pas encore là.')); const id = await DP().create(nom, parent); await X.chargerDos(true); return id; }
    async function jeterDos(id) { if (D.demo) { D.arbre = D.arbre.filter(f => f.id !== id); return; } await DP()?.core?.post({op: 'delete', id, deep: 0}); await DP()?.core?.load(true); await X.chargerDos(true); }
    /** le dossier du document, créé avec la première personne qu'on y range → [id, créé à l'instant ?] */
    async function dosPret() { await X.chargerDos(true); if (Number(D.doc.folder_id)) return [Number(D.doc.folder_id), 0]; const nom = X.dosNom(), old = (D.arbre || []).find(f => !f.parent && fold(f.name) === fold(nom)), id = old ? old.id : await creerDos(nom, 0); D.doc.folder_id = id; X.save({folder_id: id}); return [id, old ? 0 : id]; }

    /* ═════════ choisir une fiche, une enquête ═════════ */
    const picker = o => (window.LCNDA_PICKER || A().picker || A()).openPicker?.({kind: 'person', ...o});
    async function choisirFiche(nom, {neuf = true, outside = true} = {}) {
        const [f, l] = couper(nom); let L = []; if (nom) try { L = (await api('dlu_people', {names: JSON.stringify([{first: f, last: l}])})).people?.[0] || []; } catch (_) { L = []; }
        return new Promise(res => {
            let out = null; const d = ext.openDialog({eyebrow: T('UN DOCUMENT'), title: nom ? T('Sur quelle fiche mettre « {n} » ?', {n: court(nom, 50)}) : T('Sur quelle fiche ?'), wide: false, submitLabel: neuf ? T('Créer cette fiche') : T('Fermer'),
                body: `${L.length ? `<p>${esc(T('Ces fiches portent ce nom. C’est à toi de dire si c’est la même personne.'))}</p><div class="dlu-l">${L.slice(0, 12).map(c => `<div><div><h5>👤 ${esc(c.name)}</h5><small>${esc(c.years || T('sans date'))}</small></div><div class="a"><button type="button" class="button small" data-pk="${c.id}">${esc(T('C’est cette fiche'))}</button></div></div>`).join('')}</div>` : ''}<p class="dlu-row"><button type="button" class="button secondary" data-pk="autre">${esc(T('Choisir une autre fiche…'))}</button></p>${neuf ? `<h4>＋ ${esc(T('Nouvelle fiche'))}</h4><div class="dlu-ch"><label>${esc(T('Prénom'))}<input type="text" name="pf" value="${esc(f)}" autocomplete="off" maxlength="120"></label><label>${esc(SENS('Nom', 'surname'))}<input type="text" name="pl" value="${esc(l)}" autocomplete="off" maxlength="120"></label></div><label class="dlu-ck"><input type="checkbox" name="po"${outside ? ' checked' : ''}> <span>${esc(T('Hors généalogie'))}<small>${esc(T('Pour quelqu’un qui n’est pas de ta famille : la fiche existe, l’arbre ne la compte pas.'))}</small></span></label>` : ''}`,
                onSubmit: form => { if (!neuf) return true; const a = form.elements.pf.value.trim(), b = form.elements.pl.value.trim(); if (!a && !b) { toast(T('Écris au moins un nom ou un prénom.'), 'error'); form.elements.pl.focus(); return false; } out = {neuf: 1, first: a, last: b, outside: form.elements.po.checked ? 1 : 0}; }});
            d.addEventListener('click', async e => { const b = e.target.closest('[data-pk]'); if (!b) return; if (b.dataset.pk === 'autre') { const p = await picker({title: T('Choisir la fiche')}); if (p?.id) { out = {id: Number(p.id), name: p.title || p.name || p.label || ''}; d.close(); } return; } const c = L.find(z => String(z.id) === b.dataset.pk); if (c) { out = {id: c.id, name: c.name}; d.close(); } });
            d.addEventListener('close', () => res(out));
        });
    }
    /** l'enquête du document : une des enquêtes de l'app, ou une nouvelle ; sans enquête, le journal de recherche de la fiche → id | 'fiche' | null */
    async function choisirEnquete() {
        const C = ext.connexions, pid = Number(D.doc.person_id) || 0; if (!C?.chooseInvestigation) { if (pid) { D.sansEnq = true; return 'fiche'; } throw new Error(T('Les enquêtes ne sont pas prêtes : recharge la page.')); }
        const list = (await api('cx_person_investigations', {person_id: pid}).catch(() => ({}))).investigations || [];
        if (!list.length && !pid) { const p = await new Promise(res => { let ok = 0; const d = ext.openDialog({eyebrow: '🕵️ ' + T('ENQUÊTE'), title: T('Tu n’as pas encore d’enquête'), body: `<p>${esc(T('Une enquête s’ouvre sur une personne. Dis sur qui porte ce document : tu pourras la créer tout de suite.'))}</p>`, submitLabel: T('Choisir la personne'), onSubmit: () => { ok = 1; }}); d.addEventListener('close', () => res(ok)); }); if (!p) return null; const c = await choisirFiche(lead(), {neuf: false}); if (!c?.id) return null; lierLead(c); return choisirEnquete(); }
        const r = await C.chooseInvestigation({personId: pid, title: T('Dans quelle enquête ?'), items: [{}], allowNew: true, all: true, pickItem: false, newTitle: lead() ? T('D’où vient {n} ?', {n: lead()}) : ''}); if (!r) return null;
        let id = Number(r.investigation_id) || 0, title = r.title || ''; if (r.create) { const z = await A().api('save_investigation', {}, {method: 'POST', body: {person_id: r.person_id || pid, title: r.title, status: 'open'}}); id = Number((z.result || z).id) || 0; title = r.title; }
        if (!id) return null; D.sansEnq = false; D.doc.investigation_id = id; D.doc.investigation = {id, title: title || list.find(i => Number(i.id) === id)?.title || T('Enquête')}; X.save({investigation_id: id}); await X.flush(); return id;
    }
    const lierLead = c => { if (!c?.id) return; D.doc.person_id = Number(c.id); D.doc.person = {id: Number(c.id), name: c.name}; D.leadNeuf = null; X.save({person_id: Number(c.id)}); };

    /* ═════════ de la carte à ce qui est rangé ═════════ */
    const autres = (x, s, sauf) => x.F.map((F, i) => [F, val(x, F, i, s)]).filter(([F, v]) => v && !sauf.includes(F.k) && !/^(preuve|type)$/.test(F.k)).map(([F, v]) => T('{a} : {b}', {a: T(F.nom || ''), b: v})).join('\n');
    /** ce que la carte dit, pour lib/ranger_dest.php ; null : tu as fermé la fenêtre, rien n'est rangé */
    async function itDe(x, s) {
        const k = dest(x, s), g = X.grp(k); s.memo = k === 'memo' ? 1 : undefined; const it = {dest: k, degree: x.deg || '', quote: X.phraseDe(x), page: X.pageTxt(x.u), file_page: x.u}; if (s.acte) it.seen = 1; if (s.choix) it.conflict = s.choix; const date = V(x, s, 'date'); if (k === 'lien') return X.lienIt(x, s, it); if (k === 'menage') return X.menageIt(x, s, it);
        if (g === 'Sa fiche') {
            let c = cible(x, s); const q = sujet(x); if (!c && (!D.demo || !q.lead)) { c = await choisirFiche(q.lead ? lead() : q.nom, {outside: !q.lead}); if (!c) return null; s.person = c; if (q.lead) { if (c.id) lierLead(c); else D.leadNeuf = c; } }
            if (c?.id > 0) it.person_id = c.id; else if (c?.neuf) it.person = {first: c.first, last: c.last, outside: c.outside ? 1 : 0};
            if (k === 'memo') { const n = titre(x, s); it.dest = 'note'; it.title = x.s === 'pas' ? court(T('À ne pas confondre : {n}', {n}), 280) : court(n, 180); it.text = x.s === 'pas' ? autres(x, s, ['nom']) || n : n; return it; }
            if (k === 'nom') { const n = V(x, s, 'nom') || titre(x, s), [f, l] = /\s/.test(n) ? couper(n) : ['', n]; it.variant = {first: f, last: l}; it.event = {date}; return it; }
            const type = typeChoisi(x, s, k), ev = it.event = {date, place: String(s.lieu ?? lieuDe(x)).trim(), ...(Number(s.type) ? {type_id: Number(s.type)} : type ? {type_id: Number(type.id)} : {})}, sure = type && !/^(EVEN|FACT)?$/.test(type.gedcom_tag || '');
            if (x.s === 'fait') { const v = V(x, s, 'valeur') || titre(x, s), t = typeOf(x); it.title = sure && t && fold(t[2]) === fold(x.titre) ? '' : x.titre; ev.text = fold(v) === fold(date) ? '' : v; const c = V(x, s, 'com'), occu = /OCCU/.test(type?.gedcom_tag || ''); if (occu) it.title = ''; if (c && !occu) ev.text = [ev.text, c].filter(Boolean).join('\n'); else if (c) it.comment = c;
                if (x.liste) { const l = x.liste.map((g, i) => ({...g, v: s.lv?.[i] ?? g.v})).filter((_, i) => !(s.lno || []).includes(i)); if (!l.length) throw new Error(T('Coche au moins une ligne.')); const un = g => ({...ev, text: g.v, date: g.date || ''}); it.event = un(l[0]); if (l.length > 1) it.more = l.slice(1).map(g => ({event: un(g)})); } } // chaque métier coché : un événement
            else if (x.ty === 'age') { it.title = T('Âge déclaré'); ev.text = [V(x, s, 'age'), autres(x, s, ['age', 'date', 'qui'])].filter(Boolean).join('\n'); }
            else if (x.s === 'acte') { it.title = sure ? '' : x.titre; it.ref = {archive: V(x, s, 'source'), cote: V(x, s, 'cote'), view: V(x, s, 'image'), act: V(x, s, 'num')}; if (V(x, s, 'texte')) it.quote = V(x, s, 'texte').slice(0, 1900); }
            else { const t = x.s === 'libre' && x.ia ? V(x, s, 'info') : titre(x, s); if (sure) ev.text = t; else { it.title = court(t, 180); if (t.length > 180) ev.text = t; } }
            if (type?.scope === 'family' && /MARR/.test(type.gedcom_tag || '') && !D.demo) { const sp = c?.id > 0 ? ficheDe(c.id)?.spouses || [] : [], autre = conjoint(x, c), a = s.avecP ? 'autre' : s.avec || (sp.length === 1 ? sp[0].id : sp.find(z => memeNom(z.name, autre))?.id || ''); if (a === 'autre' && s.avecP) it.related_id = s.avecP.id; else if (Number(a)) it.related_id = Number(a); else if (a === 'neuf') { const [f, l] = couper(autre); it.related = {first: f, last: l, outside: 0}; } }
            return it;
        }
        if (g === 'L’enquête') {
            if (!D.demo) { const inv = Number(D.doc.investigation_id) || (D.sansEnq && Number(D.doc.person_id) ? 'fiche' : await choisirEnquete()); if (!inv) return null; if (inv === 'fiche') { if (k === 'repere') throw new Error(T('Un repère d’histoire va dans la frise d’une enquête : choisis-la d’abord.')); if (k === 'essai') throw new Error(T('Les noms à essayer vont dans une enquête : choisis-la d’abord.')); if (k === 'tableau') throw new Error(T('Un tableau gardé tel quel va dans une enquête : choisis-la d’abord.')); it.person_id = Number(D.doc.person_id); } else it.investigation_id = inv; }
            const t = titre(x, s); it.title = court(t, 280); if (t.length > 280) it.text = t; if (k === 'essai') return X.essaiIt(x, s, it); if (x.s === 'tableau') return X.tableauIt(x, s, k, it);
            if (k === 'repere') { it.event = {date, k: UI().readDate?.(date)?.k ?? null}; const plus = autres(x, s, ['date', 'ev', 'phrase', 'qui']); if (plus) it.text = plus.slice(0, 600); return it; }
            if (x.s === 'piste') { const c = V(x, s, 'cote'); if (c && !fold(t).includes(fold(c))) it.title = court(T('{a} : {b}', {a: c, b: t}), 280); const plus = x.F.map((F, i) => [F, val(x, F, i, s)]).filter(([F, v]) => v && !/^(cote|faire|preuve|pri)$/.test(F.k) && fold(v) !== fold(t)).map(([F, v]) => T('{a} : {b}', {a: F.nom, b: v})).join('\n'); const aussi = x.groupe ? X.reunisTxt(x) : ''; if (plus || aussi) it.text = [plus, aussi].filter(Boolean).join('\n').slice(0, 7000); if (/^\s*1\b/.test(V(x, s, 'pri'))) it.priority = 1; }
            else if (k === 'rien') { it.where = ''; it.title = court(t, 280); const c = V(x, s, 'concl'), l = V(x, s, 'lu'); it.ref = {years: annees(l || t).join(' ')}; if (c || l) { it.where = V(x, s, 'nom') || t; it.text = l ? autres(x, s, ['nom']) : c; } }
            else if (x.s === 'corr') it.text = autres(x, s, []); else if (x.s === 'lu') it.text = autres(x, s, ['nom']); else if (x.s === 'fait') { const c = V(x, s, 'com'); if (c) it.text = c; } else if (x.s === 'libre' && x.ia) it.text = ''; else if (/^(acte|gens|date|livre|lettre|releve|menage)$/.test(x.s)) { const plus = [autres(x, s, ['ev', 'phrase', 'qui', 'prenom', 'nom', 'livre', 'titre']), ...(x.s === 'gens' && x.faits ? x.faits.map(f => T('{a} : {b}', {a: f.nom || '', b: [f.v, f.lieu?.v].filter(Boolean).join(', ')})) : []), ...(x.membres || []).map(m => [m.prenom, m.nom, m.age, m.situ, m.metier].map(z => z?.v).filter(Boolean).join(' · ')), x.nommes?.length ? T('{a} : {b}', {a: T('Qui y est nommé'), b: x.nommes.join(', ')}) : ''].filter(Boolean).join('\n'); if (plus) it.text = plus.slice(0, 7000); }
            return it;
        }
        if (k === 'dossier') {
            const f = s.fiche || 'neuve', [a, b] = prenomNom(x, s), {plus, notes} = X.faitsIt(x, s, k), info = [x.lien === 'sibling' ? T('Frère ou sœur de {n}', {n: x.de?.[0] || lead()}) : '', autres(x, s, ['qui', 'prenom', 'nom']), notes].filter(Boolean).join('\n'); if (plus.length) it.plus = plus; if (f === 'nom') return {...it, dest: 'cite', person: {first: '', last: titre(x, s)}, text: info};
            if (f === 'lien') { let c = s.person?.id ? s.person : null; if (!c && !D.demo) { c = await choisirFiche(titre(x, s), {neuf: false}); if (!c?.id) return null; s.person = c; } if (c) it.person_id = c.id; }
            else { const col = re => { const i = x.F.findIndex(F => re.test(fold(F.nom || ''))); return i < 0 ? '' : String(val(x, x.F[i], i, s) || ''); }; if (!a && !b) throw new Error(T('Écris au moins un nom ou un prénom.')); it.dest = 'personne'; it.person = {first: a, last: b, ...(x.sexe ? {gender: x.sexe} : {}), ...(b => ({birth: b.date || '', birth_place: b.place || '', birth_text: b.text || ''}))(M().vie(col(/^(ne|nee|naissance|ne le|nee le)$/))), ...(d => ({death: d.date || '', death_place: d.place || '', death_text: d.text || ''}))(M().vie(col(/^(mort|morte|deces|decede|decedee)( le)?$/))), outside: s.fam === 'oui' ? 0 : 1, ...(vivant(x) && s.viv !== 'non' ? {living: 1} : {})}; }
            it.folder_note = info; it.folders = X.dosDe(x, s); if (!D.demo && it.folders.includes(0)) { const [id, made] = await dosPret(); it.folders = [...new Set(it.folders.map(z => z || id))]; it._made = made; } return it;
        }
        if (k === 'lieu') { const c = String(s.com ?? D.com ?? '').trim(); if (!c) { $('carte')?.querySelector('[data-k="com"]')?.focus(); throw new Error(T('Dis de quelle commune il s’agit.')); } D.com = c; const t = V(x, s, 'phrase') || titre(x, s); it.event = {date, place: c, ...(D.comId && D.comNom === c ? {place_id: D.comId} : {})}; it.title = court(t, 175); if (t.length > 175) it.text = t; return it; }
        if (k === 'courrier') { it.title = V(x, s, 'titre') || x.titre; it.text = V(x, s, 'texte') || titre(x, s); it.to = String(it.title).replace(/^\s*(?:lettre|courrier)\s*\d*\s*[.:–-]*\s*/i, '').trim(); const q = V(x, s, 'quand'); if (q) it.when = q; return it; }
        if (k === 'livre') { it.title = court(titre(x, s), 280); return it; }
        return it;
    }
    /** la fiche où l'info vient d'aller (créée avec elle, ou choisie) : les suivantes sur la même personne iront dessus */
    function adopter(x, s, it, id, rid) {
        if (it?.dest === 'lien') return X.adopterLien(x, s, it, id, rid);
        const p = it?.person, f = X.grp(dest(x, s)) === 'Sa fiche', q = sujet(x); if (id && p && it.dest !== 'cite') { s.person = {id, name: [p.first, p.last].filter(Boolean).join(' ')}; if (q.lead && f) lierLead(s.person); }
        if (s.person?.id && q.nom && f) D.quis.set(fold(q.nom), s.person); if (x.s === 'gens' && s.person?.id) D.quis.set(fold(titre(x, s)), s.person);
    }
    /** des fiches créées avec ce qui vient d'être repris sont parties avec : on ne les propose plus */
    X.partis = (ids, also) => {
        if (D.st) for (const k of also || []) if (D.st[k]?.s === 'pris') D.st[k] = {...D.st[k], s: '', label: '', open: null, it: null, quand: undefined}; // la même chose prise deux fois : l’autre proposition redevient à voir
        if (!ids?.length || !D.st) return; const G = new Set(ids.map(Number)), d = D.doc; for (const [k, v] of D.quis || []) if (G.has(Number(v.id))) D.quis.delete(k);
        for (const [k, s] of Object.entries(D.st)) for (const c of ['person', 'avecP']) if (s[c]?.id && G.has(Number(s[c].id))) { D.st[k] = {...D.st[k]}; delete D.st[k][c]; }
        if (d && G.has(Number(d.person_id))) { const [first, last] = couper(d.person?.name || ''); D.leadNeuf = first || last ? {neuf: true, first, last, outside: false} : null; d.person_id = 0; d.person = null; if (D.step === 1) X.safiche(); }
        ids.forEach(oublierFiche); D.gens.clear();
    };
    /** « Ce que tu as changé toi-même depuis reste » : ces infos n’ont pas bougé (le serveur les rend), elles restent dans l’app */
    const gardeDit = L => (L.length > 1 ? T('{n} : tu les as changées toi-même depuis.', {n: pl(L.length, 'info gardée', 'infos gardées')}) : Number(L[0]?.person_id) ? T('Gardé : tu l’as changé toi-même sur la fiche.') : T('Gardé : tu l’as changé toi-même depuis.'));
    X.garder = L => { if (!L?.length || !D.st) return; L.forEach(r => { D.st[r.key] = X.ofRow(r); }); toast(gardeDit(L)); if (!D.home) { X.relier(); X.liste(D.q); X.draw(); } };
    /** envoyer au serveur ; rend ce qui a été pris. Tout échec laisse la carte comme elle était. */
    async function envoyer(list) {
        const id = D.doc.id, doc = D.doc, prev = list.map(({x}) => [x.key, D.st[x.key] ? {...D.st[x.key]} : null]), made = list.find(z => z.it._made)?.it._made || 0; list.forEach(z => { delete z.it._made; });
        if (D.demo) { list.forEach(({x, s, it}) => { const k = dest(x, s), w = k === 'lien' ? '' : nomCible(cible(x, s)); D.st[x.key] = {...s, s: 'pris', maj: undefined, it, quand: Date.now(), open: null, label: X.grp(k) === 'Sa fiche' ? `${titre(x, s)} → ${T('Fiche de {n}', {n: w || lead()})}` : X.grp(k) === 'L’enquête' ? `${titre(x, s)} → ${D.enq} : ${T(X.DEST[k][1]).toLowerCase()}` : k === 'dossier' && it.dest !== 'cite' ? `${titre(x, s)} → ${X.dosDe(x, s).map(X.chemin).join(', ')}` : k === 'lieu' ? `${titre(x, s)} → ${it.event.place}` : k === 'lien' ? `${titre(x, s)} → ${X.lienDit(x, s)}` : k === 'menage' ? `${titre(x, s)} → ${T('Recensements')}` : ''}; }); return {prev, made: 0, taken: list.map(z => ({key: z.x.key})), refused: []}; }
        await X.flush(); list.forEach(({x, s, it}) => { D.st[x.key] = {...s}; const p = X.photos?.pour(x); if (p?.length) it.photos = p; }); let r; // 🖼 les photos de la phrase partent avec l’info
        const back = ks => prev.forEach(([k, o]) => { if (!ks || ks.has(k)) { if (o) D.st[k] = o; else delete D.st[k]; } });
        try { r = await post({op: 'take', id, items: list.map(({x, it}) => ({...X.ligne(x), it}))}); } catch (e) { back(); if (made) { doc.folder_id = 0; X.save({folder_id: 0}); await jeterDos(made).catch(() => {}); } throw e; }
        const by = new Map(list.map(z => [z.x.key, z])); if (r.source_id) doc.source_id = r.source_id; if (D.doc !== doc) return {prev, made, taken: r.taken, refused: r.refused || []}; // tu as ouvert autre chose entre-temps : tout est gardé dans son suivi
        for (const t of r.taken) {
            const {x, s, it} = by.get(t.key); adopter(x, s, it, t.person_id, t.related_id); if (t.person_id) oublierFiche(t.person_id); if (it.person) D.gens.clear();
            D.st[t.key] = {...s, s: 'pris', maj: undefined, label: t.label, open: t.open, pid: t.person_id, rid: t.related_id || undefined, it, quand: t.was?.taken_at ? Date.parse(t.was.taken_at.replace(' ', 'T')) : Date.now(), deja: t.already};
        }
        back(new Set((r.refused || []).map(z => z.key))); X.partis(r.gone); if (list.some(z => z.s.person)) X.save({pos: X.posNow()}); return {prev, made, taken: r.taken, refused: r.refused || []};
    }
    /** revenir à l'état d'avant, exactement (ce qui était rangé est repris, ou rangé de nouveau) ; vaut aussi quand tu as ouvert un autre écran entre-temps */
    const defaire = (prev, made = 0) => {
        const doc = D.doc, demo = D.demo, Z = prev.map(([k, old]) => { const x = D.by.get(k); if (!x) return null; const now = D.st[k]; if (old) D.st[k] = old; else delete D.st[k]; const l = X.ligne(x); if (now) D.st[k] = now; else delete D.st[k]; return {k, old, l}; }).filter(Boolean);
        return async () => {
            const ici = D.doc === doc || !demo && !D.demo && D.doc?.id === doc.id, remis = new Map(), K = new Map(), T1 = new Set(); let gone = [], also = [];
            if (!demo) {
                await X.flush(); const un = Z.filter(z => z.old?.s !== 'pris'), re = Z.filter(z => z.old?.s === 'pris' && z.old.it);
                if (un.length) { const r = await post({op: 'untake', id: doc.id, keys: un.map(z => z.k)}); gone = r.gone || []; also = (r.also || []).filter(k => !Z.some(z => z.k === k)); (r.kept || []).forEach(z => K.set(z.key, z)); if (K.size && K.size === Z.length) throw new Error(T('tu l’as changé toi-même depuis, c’est gardé')); const m = un.filter(z => !K.has(z.k)); if (m.length) await post({op: 'mark', id: doc.id, items: m.map(z => ({...z.l, state: z.old?.s || '', dest: z.old?.dest || '', follow: z.old?.et || ''}))}); }
                if (re.length) { const r = await post({op: 'take', id: doc.id, items: re.map(z => ({...z.l, it: {...z.old.it}}))}); gone.push(...(r.gone || [])); r.taken.forEach(t => remis.set(t.key, {label: t.label, open: t.open, pid: t.person_id, rid: t.related_id || undefined})); (r.refused || []).forEach(t => (t.still ? T1.add(t.key) : remis.set(t.key, {s: '', label: '', open: null, it: null}))); if (r.refused?.length) toast(r.refused[0].error, 'error'); }
                if (made && !K.size) { await post({op: 'save', id: doc.id, folder_id: 0}); if (ici) D.doc.folder_id = 0; await jeterDos(made).catch(() => {}); }
            }
            if (K.size) toast(gardeDit([...K.values()])); if (!ici) return; for (const {k, old} of Z) { if (K.has(k)) { D.st[k] = X.ofRow(K.get(k)); continue; } if (T1.has(k)) continue; if (!old) { delete D.st[k]; continue; } const m = remis.get(k), s = D.st[k] = {...old, ...(m || {})}, x = D.by.get(k); if (m?.pid && x) adopter(x, s, s.it, m.pid, m.rid); }
            X.partis(gone, also); D.fiches.clear(); D.checks.clear(); D.gens.clear(); if (!D.home) { X.relier(); X.liste(D.q); } return redess();
        };
    };
    const photo = xs => xs.map(x => [x.key, D.st[x.key] ? {...D.st[x.key]} : null]);
    /** dire ce qui vient de se faire : « ↶ Annuler », puis « ↷ Rétablir » (pas quand un dossier avait été créé avec : l'annuler l'a retiré) */
    const dire = (msg, prev, made = 0) => { const apres = prev.map(([k]) => [k, D.st[k] ? {...D.st[k]} : null]); return A().undoToast ? A().undoToast(msg, {undo: defaire(prev, made), redo: made ? null : defaire(apres)}) : toast(msg); };
    /** ouvrir ce qui a été rangé */
    function ouvrirOu(o) {
        if (!o) return; const list = t => { const st = A().state; st.listType = t; if (st.module === 'listes') { A().renderSidebar?.(); A().renderListes?.(++st.workspaceToken); } A().setModule?.('listes'); }; X.flush(); X.save({pos: X.posNow()});
        if (o.kind === 'person') return A().openPersonById?.(Number(o.id)); if (o.kind === 'investigation') return ext.openInvestigation?.(Number(o.id)); if (o.kind === 'place') return ext.openPlace?.(Number(o.id)); if (o.kind === 'folder') return DP()?.open?.(Number(o.id));
        if (o.kind === 'courrier') return list('courriers'); if (o.kind === 'cite') return list('cited_names'); if (o.kind === 'atelier') { const st = A().state; st.enquetesTab = 'atelier'; return A().setModule?.('enquetes'); }
    }
    X.ouvrirOu = ouvrirOu;

    /* ═════════ les gestes ═════════ */
    function lireCarte(x) {
        const el = $('carte'), s = {...sx(x)}, v = {}; if (!el?.querySelector('[data-k="dest"]')) return s; el.querySelectorAll('[data-v]').forEach(e => { const i = +e.dataset.v; if (e.value !== String(x.F[i].v)) v[X.cleF(x, i)] = e.value; }); if (el.querySelector('[data-l]')) { const l = [...el.querySelectorAll('[data-l]:not(:checked)')].map(e => +e.dataset.l); s.lno = l.length ? l : undefined; const lv = {}; el.querySelectorAll('[data-lv]').forEach(e => { const g = x.liste?.[+e.dataset.lv]; if (g && e.value.trim() && e.value !== g.v) lv[+e.dataset.lv] = e.value.trim(); }); s.lv = Object.keys(lv).length ? lv : undefined; if (x.F[0].k === 'valeur' && sx(x).v) { const c = X.chg(x, 0, sx(x)); if (c !== undefined) v[X.cleF(x, 0)] = c; } } s.v = Object.keys(v).length ? v : undefined;
        el.querySelectorAll('[data-k]').forEach(e => { const k = e.dataset.k; if (k === 'lieu') { s.lieu = e.value.trim() === lieuDe(x) ? undefined : e.value.trim(); return; } if (k === 'avec') { s.avec = e.value === 'non' ? 'non' : e.value; return; } if (k === 'viv') { s.viv = e.checked ? undefined : 'non'; return; } if (k === 'com') { s.com = e.value.trim() || undefined; return; } s[k] = e.type === 'checkbox' ? e.checked || undefined : e.value || undefined; });
        if (s.dest === dflt0(x)) s.dest = undefined; if (el.querySelector('[data-k="first"]')) { const [f, l] = couper(titre(x, {...s, first: undefined, last: undefined})); if ((s.first || '') === f && (s.last || '') === l) { s.first = undefined; s.last = undefined; } else { s.first = s.first || ''; s.last = s.last || ''; } }
        const d = [...el.querySelectorAll('[data-dd]:checked')].map(e => +e.dataset.dd); if (el.querySelector('[data-dd]')) s.dos = d.length ? d : undefined; const c = el.querySelector('[name="dlu-ch"]:checked'); if (c) s.choix = c.value; X.lireF(el, x, s); return s;
    }
    const dflt0 = x => dest(x, {}); X.lireCarte = lireCarte;
    const poser = (x, s, what) => { D.st[x.key] = s; X.mark(x, what); };
    const marquer = (state, msg) => () => { const x = cur(); if (!x) return; const av = photo([x]), s = state === 'non' ? {...sx(x)} : lireCarte(x); poser(x, {...s, s: state}, {state, dest: s.dest || ''}); if (msg) dire(msg(), av); if (X.O.auto || state === 'passe') X.suivante(); else X.d2(); };
    const F2 = X.F2 = {
        pris: seul(async () => {
            const x = cur(); if (!x) return; if (dest(x, lireCarte(x)) === 'recueil') return registre(x); await X.gensPrets(x, lireCarte(x)); if (cur() !== x || X.demande(x)) return; const s = lireCarte(x), was = sx(x).s === 'pris', it = await itDe(x, s); if (!it || cur() !== x) return;
            const doc = D.doc, r = await envoyer([{x, s, it}]), z = sx(x); if (D.doc !== doc) return; dire(z.deja ? T('C’était déjà rangé : {l}', {l: z.label}) : T(was ? 'Enregistré : {l}' : 'Ajouté : {l}', {l: z.label || X.ouDit(x).replace(/^\S+ /, '')}), r.prev, r.made); if (X.O.auto && !was) X.suivante(); else X.d2();
        }),
        doute: marquer('doute', () => T('Gardé dans tes doutes')), non: marquer('non', () => T('Laissé de côté')), passe: marquer('passe'),
        panier: seul(async () => { const x = cur(); if (x) await panier(x); X.d2(); }),
        retirer: () => retirer(cur()), plus2() { D.max += 300; X.lignes(); }, plusS() { D.maxS = (D.maxS || 300) + 500; X.d3(); }, fermer() { D.pass = null; if (RO()) return X.aller(3); D.page = cur()?.u || D.page; X.d2(); },
        passage() { const p = D.pass, b = B(p.b), t = p.c >= 0 ? b.cells[p.c].text : b.text, ph = M().phrase(D.model, p), i = Math.max(0, t.indexOf(ph)); D.pass = null; const a = {b: p.b, c: p.c, i, j: i + ph.length}, x = libre([a], [{k: 'texte', nom: 'Le passage', raw: ph, v: ph, a, long: 1}], ph); X.mark(x); X.allerA(x); },
        prendre() { prendrePassage(D.pris); },
        autrepers() { const x = cur(); if (!x) return; poser(x, {...lireCarte(x), fiche: 'neuve', person: undefined}, {}); X.carte(); },
        async fiche() { const x = cur(); if (!x) return; const s = lireCarte(x); D.st[x.key] = s; const gens = x.s === 'gens', q = sujet(x), c = await choisirFiche(gens ? titre(x, s) : q.lead ? lead() : q.nom, {neuf: !gens, outside: !q.lead}); if (!c) return; if (!gens && q.lead && c.id && !Number(D.doc.person_id)) lierLead(c); else s.person = c; if (gens) s.fiche = 'lien'; poser(x, s, {}); X.carte(); },
        moi() { const x = cur(); if (!x) return; const s = lireCarte(x), n = sujet(x).nom; if (n && !X.quide(x).pas) (D.moi ||= new Set()).add(fold(n)); s.lead = 1; s.person = undefined; s.nomme = undefined; poser(x, s, {}); X.carte(); },
        async neuve() { const x = cur(); if (!x) return; const s = lireCarte(x), q = sujet(x), [f, l] = couper(q.lead ? lead() : q.nom); D.st[x.key] = s; if (!f && !l || !l) { const c = await choisirFiche(q.lead ? lead() : q.nom, {outside: !q.lead}); if (!c) return; s.person = c; } else s.person = {neuf: 1, first: f, last: l, outside: q.lead ? 0 : 1}; if (q.lead && s.person.neuf) { D.leadNeuf = s.person; s.person = undefined; } poser(x, s, {}); X.carte(); },
        enq: seul(async () => { const x = D.step === 2 && cur(); if (x) D.st[x.key] = lireCarte(x); await choisirEnquete(); X.draw(); }),
        enqsans() { D.doc.investigation_id = 0; D.doc.investigation = null; X.save({investigation_id: 0}); X.d1(); }, enqouvre() { X.flush(); ext.openInvestigation?.(D.doc.investigation.id); },
        sousdos() { const x = cur(); D.st[x.key] = lireCarte(x); D.newd = 'carte'; X.carte(); $('carte').querySelector('.dlu-new input')?.focus(); }, newno() { D.newd = null; if (D.step === 4) X.dossiers(); else X.carte(); },
        newok: seul(async b => {
            const w = b.closest('.dlu-new'), n = w.querySelector('input').value.trim(); if (!n) { w.querySelector('input').focus(); return; } const c = w.dataset.new === 'carte'; let made = 0, id; D.newd = null;
            if (c) { const x = cur(), s = lireCarte(x), av = photo([x]); let up = X.dosDe(x, s).at(-1); if (!up) [up, made] = await dosPret(); id = await creerDos(n, up); s.dos = [id]; poser(x, s, {}); X.carte(); const retour = defaire(av); undoToast(T('Dossier « {n} » créé', {n}), async () => { await jeterDos(id); if (made) { D.doc.folder_id = 0; X.save({folder_id: 0}); await jeterDos(made); } await retour(); }); }
            else { id = await creerDos(n, Number(w.dataset.new)); X.dossiers(); undoToast(T('Dossier « {n} » créé', {n}), async () => { await jeterDos(id); await redess(); }); }
        }),
        dosautre: seul(async () => { const x = cur(), s = lireCarte(x); D.st[x.key] = s; const r = await DP()?.choose({title: T('Dans quels dossiers ?'), value: X.dosDe(x, s).filter(Boolean), multiple: true}); if (!r) return; await X.chargerDos(true); s.dos = r.length ? r.map(Number) : undefined; poser(x, s, {}); X.carte(); }),
        dosdoc: seul(async () => { if (D.demo) return toast(T('Dans l’exemple, le dossier reste celui-ci.')); const r = await DP()?.choose({title: T('Dossier pour les gens cités'), value: Number(D.doc.folder_id) ? [Number(D.doc.folder_id)] : [], multiple: false}); if (!r) return; await X.chargerDos(true); D.doc.folder_id = Number(r[0]) || 0; X.save({folder_id: D.doc.folder_id}); X.d1(); }),
        lotdos: seul(async b => { if (D.demo) { await X.chargerDos(); return UI().menuAt(b, D.arbre.map(f => ({icon: '📁', label: X.chemin(f.id), run: () => { D.lot = f.id; X.lignes(); }}))); } const r = await DP()?.choose({title: T('Dans quel dossier ?'), value: D.lot ? [D.lot] : Number(D.doc.folder_id) ? [Number(D.doc.folder_id)] : [], multiple: false}); if (!r) return; await X.chargerDos(true); D.lot = Number(r[0]) || undefined; X.lignes(); }),
        touscoches() { if (D.coches.size) D.coches.clear(); else D.list.slice(0, 500).forEach(x => D.coches.add(x.key)); X.lignes(); }, ranger: seul(() => rangerLot()),
        celieu(b) { const x = cur(), i = $('carte').querySelector('[data-k="lieu"]'); if (!x || !i) return; i.value = b.dataset.lieu; poser(x, lireCarte(x), {}); rafraichir(); $('carte').querySelector('[data-k="lieu"]')?.focus({preventScroll: true}); },
        commune: seul(async () => { const x = cur(), s = lireCarte(x); D.st[x.key] = s; const p = await (window.LCNDA_PICKER || A().picker || A()).openPicker?.({kind: 'place', title: T('Quelle commune ?')}); if (!p?.id) return; D.comId = Number(p.id); D.comNom = D.com = s.com = String(p.title || p.name || p.label || ''); X.carte(); }),
        panenq: seul(() => panierEnquete()), panvide: seul(() => panierVide()), panouv() { ext.connexions?.openBasketView ? ext.connexions.openBasketView() : ext.connexions?.openBasket?.(); },
        vprend: seul(() => prendreVersion()), vnon() { D.nv?.R?.lecteur?.fermer(); D.nv = null; $('vr').innerHTML = ''; }, vf() { choisirVersion(); }, v3() { comparer({model: M().fromNodes(window.LCNDA_DOC_DEMO(3))}, {}); }, vback: seul(() => versionAvant()),
        cons() { copier(CONS(), T('Consigne copiée. Colle-la à ton IA, avec le document.')); }, iago: () => lireIA(), iaex() { D.iaTxt = $('ia').value = IAEX(); lireIA(); }, iaok: () => iaDansListe(),
        cop() { copier(suiviTexte(), T('Le suivi est copié')); }, ouvrir() { ouvrirOu(sx(cur()).open); },
        maison() { X.flush().then(() => X.home()); }, stop() { X.stop(); X.home(); }, choisir() { $('in')?.click(); }, deja() { X.deja(); }, ex(b) { X.exemple(b.dataset.v === 'livre' ? 'livre' : 2); }, prec() { X.aller(Math.max(1, D.step - 1)); }, suiv() { X.aller(Math.min(4, D.step + 1)); },
        plus(b) { menuDocument(b); }, voirmedia(b) { X.original({media_id: Number(b.dataset.id)}); }, relire() { const f = X.encore; X.encore = null; X.recevoir(f, X.ctx || {}); }, pasgarder: seul(() => X.pasGarder()),
        reset() { const av = {...X.O}; X.setO({...X.DEF}); X.batir(); X.liste(D.q); if (!cur()) D.sel = D.list[0]?.key || null; X.reglages(); X.draw(); undoToast(T('Réglages remis comme au départ'), async () => { X.setO(av); if (D.home) return; X.batir(); X.liste(D.q); X.reglages(); X.draw(); }); },
        mesnoms() { const have = new Set(X.noms().map(fold)); D.doc.names = [...X.noms(), ...(D.mesNoms || []).filter(n => !have.has(fold(n)))].join(', '); relire({names: D.doc.names}); },
        lead: seul(async () => { const c = await choisirFiche(lead()); if (!c) return; if (c.id) lierLead(c); else D.leadNeuf = c; if (!lead() && nomCible(c)) { D.doc.lead_name = nomCible(c); return relire({lead_name: D.doc.lead_name}); } D.fiches.clear(); X.d1(); }),
        leadsans() { D.doc.person_id = 0; D.doc.person = null; D.leadNeuf = null; X.save({person_id: 0}); X.d1(); }, leadouvre() { X.flush(); A().openPersonById?.(Number(D.doc.person_id)); },
    };
    /** un réglage du document a changé : relire ce qu'il dit, garder ce que tu as fait */
    function relire(f) { const d = D.doc; X.save(f); X.batir(); X.liste('reste'); D.sel = D.list[0]?.key || null; D.page = D.list[0]?.u || 1; X.apres(() => { if (D.doc === d) X.draw(); }); }
    /** étape 1 : la fiche de la personne dont parle le document */
    X.safiche = () => {
        const el = $('safiche'); if (!el) return; const d = D.doc, ro = RO(), P = d.person, n = lead();
        if (P) { el.innerHTML = `<span class="dlu-pris">👤 ${esc(P.name)}</span><button type="button" class="button secondary small" data-f="leadouvre">${esc(T('Ouvrir'))}</button>${ro ? '' : `<button type="button" class="button secondary small" data-f="lead">${esc(T('Changer'))}</button><button type="button" class="button secondary small" data-f="leadsans">✕ ${esc(T('Retirer'))}</button>`}`; return; }
        if (D.demo) { el.innerHTML = `<span class="muted">${esc(n ? T('Une fiche inventée, pour l’exemple') : T('Aucune : l’app te demandera la fiche à chaque info.'))}</span>`; return; } if (ro) { el.innerHTML = `<span class="muted">${esc(T('Aucune'))}</span>`; return; }
        if (D.leadNeuf) { el.innerHTML = `<span class="dlu-pris">👤 ${esc(nomCible(D.leadNeuf))} <small>${esc(T('nouvelle fiche, créée avec la première info'))}</small></span><button type="button" class="button secondary small" data-f="lead">${esc(T('Changer'))}</button>`; return; }
        const L = n ? candidats(n) || [] : []; el.innerHTML = `${L.slice(0, 4).map(c => `<button type="button" class="button secondary small" data-lead="${c.id}">${esc(T('C’est {n}', {n: lien(c)}))}</button>`).join('')}<button type="button" class="button secondary small" data-f="lead">${esc(T('Choisir une fiche…'))}</button>${n || L.length ? '' : `<small class="muted">${esc(T('Aucune : l’app te demandera la fiche à chaque info.'))}</small>`}`;
    };
    /** après l'ouverture : les dossiers, les fiches déjà choisies pour les mêmes noms */
    X.accueilFiche = async () => { D.quis = new Map(); D.moi = new Set(D.all.filter(x => sx(x).lead && !X.quide(x).pas).map(x => fold(X.quide(x).nom || '')).filter(Boolean)); D.all.forEach(x => { const s = sx(x), q = sujet(x); if (s.s === 'pris' && s.person?.id) { if (q.nom) D.quis.set(fold(q.nom), s.person); if (x.s === 'gens') D.quis.set(fold(titre(x, s)), s.person); } }); const doc = D.doc; D.leadNeuf = null; await X.chargerDos(true); if (D.doc === doc && Number(doc.folder_id)) X.apres(() => { if (D.doc !== doc || D.home) return; if (D.step === 1) X.d1(); else if (D.step === 2) rafraichir(); }); };

    const retirer = seul(async x => { if (!x) return; const av = photo([x]), s = sx(x); let r = {}; if (!D.demo) { await X.flush(); r = await post({op: 'untake', id: D.doc.id, keys: [x.key]}); if (r.kept?.length) return X.garder(r.kept); if (s.pid) oublierFiche(s.pid); D.gens.clear(); } const place = s.dest === dflt0(x) ? undefined : s.dest; D.st[x.key] = {...s, dest: place, s: '', quand: undefined, label: '', open: null, it: null, maj: undefined}; if (!D.demo && place !== s.dest && !x.fant) X.mark(x, {dest: ''}); X.partis(r.gone, r.also); /* la place d’office n’est pas une réponse à retenir */ const msg = r.left?.length ? T('Retiré de l’app. Sa fiche reste : il y a autre chose dessus.') : x.fant ? T('Retiré de l’app.') : T('Retiré de l’app. La proposition reste dans ta liste.'); if (x.fant) { X.relier(); if (D.sel === x.key) D.sel = null; X.liste(D.q); } X.draw(); if (!x.fant) return dire(msg, av); undoToast(msg, async () => { D.st[x.key] = av[0][1]; if (!D.demo) await post({op: 'take', id: D.doc.id, items: [{key: x.key, kind: x.s, title: x.titre, phrase: X.phraseDe(x), page: av[0][1].it?.page || '', file_page: x.fp || 0, degree: x.deg || '', it: av[0][1].it}]}); X.relier(); X.liste(D.q); await redess(); }); });

    /** ranger plusieurs personnes d'un coup dans un dossier ; un nom déjà porté par une fiche : on te demande laquelle */
    async function rangerLot() {
        const L = D.list.filter(x => D.coches.has(x.key) && x.s === 'gens'); if (!L.length) return; if (L.length > 500) throw new Error(T('Au plus 500 à la fois.')); await X.chargerDos(); let dos = D.lot ?? (Number(D.doc.folder_id) || 0), P = []; const nomDos = X.chemin(dos);
        if (!D.demo) { for (let i = 0; i < L.length; i += 100) P.push(...((await api('dlu_people', {names: JSON.stringify(L.slice(i, i + 100).map(x => { const [f, l] = prenomNom(x, sx(x)); return {first: f, last: l}; }))})).people || [])); }
        const choix = new Map(), flou = L.filter((x, i) => (P[i] || []).length && !(sx(x).person?.id || sx(x).s === 'pris'));
        if (flou.length) {
            const ok = await new Promise(res => { let v = false; const d = ext.openDialog({eyebrow: '📁 ' + T('LES GENS CITÉS'), title: T('Ces noms ont déjà une fiche'), wide: true, body: `<p>${esc(T('C’est à toi de dire si c’est la même personne.'))}</p><div class="dlu-l">${flou.map(x => `<div><div><h5>${esc(titre(x))}</h5><small>${esc(wh(x.u))} · ${esc(court(X.phraseDe(x), 120))}</small></div><div class="a"><select data-qui="${x.no}" aria-label="${esc(titre(x))}"><option value="">${esc(T('Choisis…'))}</option>${P[L.indexOf(x)].slice(0, 12).map(c => `<option value="${c.id}">${esc(T('C’est {n}', {n: lien(c)}))}</option>`).join('')}<option value="neuve">＋ ${esc(T('Nouvelle fiche'))}</option><option value="nom">${esc(T('Aucune, juste son nom'))}</option></select></div></div>`).join('')}</div>`, submitLabel: T('Ranger'), onSubmit: form => { const s = [...form.querySelectorAll('[data-qui]')], vide = s.find(z => !z.value); if (vide) { toast(T('Choisis pour chacun, ou « Nouvelle fiche ».'), 'error'); vide.focus(); return false; } s.forEach(z => choix.set(D.all[+z.dataset.qui].key, z.value)); v = true; }}); d.addEventListener('close', () => res(v)); }); if (!ok) return;
        }
        let made = 0; if (!dos && !D.demo) [dos, made] = await dosPret(); const list = [], C = new Map(P.flat().map(c => [String(c.id), c]));
        for (const x of L) { const s = {...sx(x)}, c = choix.get(x.key); s.dest = undefined; s.dos = [...new Set([...(s.s === 'pris' ? X.dosDe(x, s) : []), dos || 1])]; if (c === 'neuve' || c === 'nom') { s.fiche = c === 'neuve' ? undefined : 'nom'; s.person = undefined; } else if (c) { s.fiche = 'lien'; s.person = {id: Number(c), name: C.get(c)?.name || ''}; } else if (s.person?.id) s.fiche = 'lien'; const it = await itDe(x, {...s, s: ''}); if (it) list.push({x, s, it}); }
        const doc = D.doc, r = await envoyer(list), n = r.taken.length; if (D.doc !== doc) return; D.coches.clear(); X.liste(D.q); X.d2(); dire(T('{n} dans « {d} »', {n: pl(n, 'personne rangée', 'personnes rangées'), d: Number(dos) ? X.chemin(dos) : nomDos}) + (r.refused.length ? ' ' + T('{n} : {e}', {n: pl(r.refused.length, 'refusée'), e: r.refused[0].error}) : ''), r.prev, made || r.made);
    }

    /* ═════════ le panier (les paniers de l'app) ═════════ */
    const datum = x => ({kind: 'datum', title: court(titre(x), 480), value: X.phraseDe(x).slice(0, 4000), data: {source: X.source(), page: wh(x.u)}, origin: {kind: 'document', id: D.doc.id, label: court(`${X.source()}, ${wh(x.u)}`, 280), screen: 'listes', open: {doc_lu: D.doc.id, page: x.u, phrase: court(X.txt(x.ou[0] || {b: -1}), 300)}}});
    async function panier(x) {
        const s = lireCarte(x), ids = s.pan; if (ids) { if (!D.demo && Array.isArray(ids)) await A().api('cx_write', {}, {method: 'POST', body: {op: 'basket_remove', ids}}); poser(x, {...s, pan: undefined}, {}); ext.connexions?.refresh?.(); return undoToast(T('Retiré du panier'), async () => { await remettre(x); await redess(); }); }
        await remettre(x, s); undoToast(T('Dans le panier'), async () => { const p = sx(x).pan; if (!D.demo && Array.isArray(p)) await A().api('cx_write', {}, {method: 'POST', body: {op: 'basket_remove', ids: p}}); poser(x, {...sx(x), pan: undefined}, {}); ext.connexions?.refresh?.(); await redess(); });
    }
    async function remettre(x, s = sx(x)) { let pan = true; if (!D.demo && ext.connexions?.take) { const r = await ext.connexions.take([datum(x)], {quiet: true}); if (r?.ids?.length) pan = r.ids.map(Number); } poser(x, {...s, pan}, {}); }
    async function panierVide() { const L = D.all.filter(x => sx(x).pan), ids = L.flatMap(x => (Array.isArray(sx(x).pan) ? sx(x).pan : [])); if (!D.demo && ids.length) await A().api('cx_write', {}, {method: 'POST', body: {op: 'basket_remove', ids}}); L.forEach(x => poser(x, {...sx(x), pan: undefined}, {})); ext.connexions?.refresh?.(); X.d4(); undoToast(T('Panier vidé'), async () => { for (const x of L) await remettre(x); await redess(); }); }
    /** tout ce qui est vérifié dans le panier part aussi dans l'enquête (ce qui est sur une fiche y reste) */
    async function panierEnquete() {
        const L = D.all.filter(x => sx(x).pan && sx(x).s === 'pris'); if (!L.length) return; if (D.demo) { const av = photo(L); L.forEach(x => { const s = {...sx(x), pan: undefined}; if (X.grp(dest(x)) !== 'L’enquête' && x.s !== 'gens') { s.dest = x.s === 'acte' ? 'doc' : 'note'; s.label = `${titre(x)} → ${D.enq} : ${T(X.DEST[s.dest][1]).toLowerCase()}`; } D.st[x.key] = s; }); X.d4(); return dire(T('{n} dans l’enquête', {n: pl(L.length, 'info')}), av); }
        const inv = Number(D.doc.investigation_id) || await choisirEnquete(); if (!Number(inv)) return; const N = L.filter(x => X.grp(dest(x)) !== 'L’enquête'), ids = L.flatMap(x => (Array.isArray(sx(x).pan) ? sx(x).pan : [])); let r = null;
        if (N.length) r = await A().api('cx_write', {}, {method: 'POST', body: {op: 'inv_receive', investigation_id: inv, mode: 'each', items: N.map(datum)}}); if (ids.length) await A().api('cx_write', {}, {method: 'POST', body: {op: 'basket_remove', ids}}); L.forEach(x => poser(x, {...sx(x), pan: undefined}, {})); ext.connexions?.refresh?.(); X.d4();
        undoToast(T('{n} dans l’enquête « {e} »', {n: pl(L.length, 'info'), e: court(D.doc.investigation?.title, 40)}), async () => { if (r) await A().api('cx_write', {}, {method: 'POST', body: {op: 'inv_receive_undo', ...r}}); for (const x of L) await remettre(x); await redess(); });
    }

    /* ═════════ prendre un passage à la main ═════════ */
    function libre(ou, F, tit, ia) { const u = B(ou[0].b), key = 'libre|' + fold(tit).slice(0, 60) + '|' + (u.page || u.n); if (D.by.has(key)) return D.by.get(key); D.libres.push({s: 'libre', ico: '✂️', titre: tit, F, ou, refs: M().refs(tit).flatMap(r => r.ids || []), key, ia: ia ? 1 : 0}); X.relier(); return D.by.get(key); }
    function prendrePassage(t0) {
        const L = String(t0 || '').split(/\n+/).map(s => s.trim()).filter(s => s.length > 1), ou = [], f = s => M().find(D.model, s, 40); for (const s of L.length > 1 && f(t0).length ? [t0] : L) { const l = f(s), a = l.find(z => B(z.b).u === D.page) || l[0]; if (!a) return toast(T('Je ne retrouve pas ce passage mot pour mot dans le document. Prends un morceau plus court.'), 'error'); ou.push(a); }
        if (!ou.length) return; const t = ou.map(X.txt).join(' '); D.pris = ''; getSelection()?.removeAllRanges(); const x = libre(ou, [{k: 'texte', nom: 'Le passage', raw: t, v: t, a: ou[0], long: 1, plus: ou.slice(1)}], t); X.mark(x); X.liste('libre'); X.allerA(x); toast(T('Le passage est dans ta liste. Dis où il va.'));
    }

    /* ═════════ la réponse d'une IA ═════════ */
    const CONS = () => T('Lis le document que je te donne. Rends-moi seulement un tableau JSON, une ligne par information :') + '\n[{"info":"' + T('ce que dit le document, en quelques mots') + '","citation":"' + T('la phrase exacte du document, recopiée mot pour mot') + '","page":12}]\n' + T('N’invente rien. N’ajoute rien que le document ne dit pas. Si une information n’est pas écrite, ne la mets pas. Garde les « peut-être », les « environ » et les points d’interrogation.');
    const IAEX = () => JSON.stringify([{info: 'Il arrive à Valombre vers 1805', citation: 'Étienne Mazaud arrive à Valombre vers 1805.', page: 2}, {info: 'Il est né à Montredon le 3 mai 1779', citation: 'Étienne Mazaud est né à Montredon le 3 mai 1779.', page: 3}, {info: 'Ses témoins sont du même métier', citation: 'Ses deux témoins sont du même métier que lui.', page: 4}], null, 1);
    function lireIA() {
        const t = $('ia').value, i = t.indexOf('['), j = t.lastIndexOf(']'); let L = null; try { L = JSON.parse(t.slice(i, j + 1)); } catch (_) { L = null; } const el = $('iar'); X.iaOpen = true; if (!Array.isArray(L) || !L.length) { D.iav = null; D.iaHtml = el.innerHTML = `<p class="dlu-al">${esc(T('Je ne reconnais pas de tableau dans cette réponse. Utilise la consigne, puis colle toute la réponse.'))}</p>`; return; }
        const W = M().verify(D.model, L.filter(z => z && typeof z === 'object').slice(0, 2000)), ok = W.filter(v => v.ok && String(v.info || '').trim()); D.iav = ok; D.iaHtml = el.innerHTML = `<div class="dlu-up${ok.length < W.length ? ' ko' : ''}"><b>${esc(T('{a} dans le document, {b}', {a: pl(ok.length, 'phrase retrouvée', 'phrases retrouvées'), b: pl(W.length - ok.length, 'refusée')}))}</b><ul>${W.slice(0, 80).map(v => `<li>${v.ok ? '✓' : '⛔'} ${esc(court(v.info, 90))} <small>${esc(v.ok ? wh(B(v.ou[0].b).u) + (v.pageOk ? '' : ', ' + T('et pas p. {n}', {n: String(v.page0 ?? L.find(z => z.info === v.info)?.page ?? '?').slice(0, 12)})) : T('cette phrase n’est pas dans le document'))}</small></li>`).join('')}</ul>${ok.length ? `<div class="dlu-row"><button type="button" class="button" data-f="iaok">${esc(ok.length > 1 ? T('Mettre les {n} dans ma liste à vérifier', {n: nb(ok.length)}) : T('Mettre la phrase dans ma liste à vérifier'))}</button></div>` : ''}</div>`;
    }
    function iaDansListe() { let n = 0; for (const v of D.iav || []) { const a = v.ou[0], t = X.txt(a), info = String(v.info).trim(), x = libre([a], [{k: 'info', nom: 'L’info, écrite par l’IA', raw: info, v: info.slice(0, 400), a: null}, {k: 'texte', nom: 'La phrase du document', raw: t, v: t, a, long: 1}], info.slice(0, 200), 1); X.mark(x); n++; } D.ch = null; X.liste('libre'); D.sel = D.list[0]?.key || null; D.page = D.list[0]?.u || 1; D.pass = null; X.aller(2); toast(T('{n} dans ta liste, à vérifier', {n: pl(n, 'phrase')})); }

    /* ═════════ une nouvelle version du document ═════════ */
    async function choisirVersion() { const inp = $('in2'); if (inp) inp.click(); }
    async function versionFichier(file) {
        if (!file) return; const lu2 = $('lu2'), say = m => { if (lu2) lu2.innerHTML = m ? UI().spinner(m) : ''; }, doc = D.doc; say(T('Je lis le document…'));
        try { const f = await X.readFile(file, () => D.doc === doc && !!X.root?.isConnected); if (f.finger === doc.finger) { say(''); return toast(T('C’est exactement le même fichier : rien n’a changé.')); } let R; if (f.pdf) R = await f.lire(); else R = X.readText(f.data); if (D.doc !== doc) return R.lecteur?.fermer(); if (M().about(R.model).vide) { R.lecteur?.fermer(); throw new Error(T('Ce document n’a pas de texte.')); } say(''); comparer(R, f); } catch (e) { say(''); const m = X.LIRE().dire(e); if (m) toast(m, 'error'); }
    }
    function comparer(R, f) {
        const un = X.unites(R.model, R.pdf), about = M().about(R.model), raw = X.extraire(R.model), C = M().compare(D.raw, raw.filter(() => true)); D.nv?.R?.lecteur?.fermer(); D.nv = {R, un, about, raw, C, f}; const p = x => (un.unit === 'page' ? T('p. {n}', {n: nb(R.model.blocks[x.ou[0].b].u)}) : T('partie {n}', {n: nb(R.model.blocks[x.ou[0].b].u)}));
        const pris = C.changees.filter(z => sx(z.a).s === 'pris'), li = (l, g) => `<ul>${l.slice(0, 60).map(g).join('')}${l.length > 60 ? `<li>${esc(T('et {n} autres', {n: nb(l.length - 60)}))}</li>` : ''}</ul>`;
        $('vr').innerHTML = `<div class="dlu-up"><b>« ${esc(court(about.titre, 70))} »${about.version ? ', ' + esc(T('version {v}', {v: about.version})) : ''}</b><p>${[C.neuves.length && pl(C.neuves.length, 'proposition nouvelle', 'propositions nouvelles'), C.changees.length && pl(C.changees.length, 'changée'), C.retirees.length && pl(C.retirees.length, 'qui n’y est plus', 'qui n’y sont plus'), pl(C.pareilles, 'pareille')].filter(Boolean).map(esc).join(' · ')}</p>
${C.changees.length ? `<h4>${esc(pris.length ? T('Ce qui change, dont {n} que tu as déjà pris', {n: nb(pris.length)}) : T('Ce qui change'))}</h4>` + li(C.changees, z => `<li>${esc(court(z.b.titre, 70))} : ${z.d.filter(([F]) => F.k !== 'preuve').slice(0, 2).map(([F, G]) => `<s class="muted">${esc(court(G?.v || T('rien'), 60))}</s> → <b>${esc(court(F.v, 70))}</b>`).join(' ; ')}${z.deg ? ` <small>(${esc(T(DEG[z.a.deg] || '?'))} → ${esc(T(DEG[z.b.deg] || '?'))})</small>` : ''} <small>${esc(p(z.b))}</small>${sx(z.a).s === 'pris' ? ` <span class="dlu-st ask">${esc(T('déjà pris : tu décideras'))}</span>` : ''}</li>`) : ''}
${C.neuves.length ? `<h4>${esc(T('Ce qui est nouveau'))}</h4>` + li(C.neuves, x => `<li>${x.ico} ${esc(court(x.titre, 110))} <small>${esc(p(x))}</small></li>`) : ''}
${C.retirees.length ? `<h4>${esc(T('Ce qui n’y est plus'))}</h4>` + li(C.retirees, x => `<li><s class="muted">${esc(court(x.titre, 110))}</s>${sx(x).s === 'pris' ? ` <span class="dlu-st go">${esc(T('gardé dans l’app'))}</span>` : ''}</li>`) : ''}
<div class="dlu-row"><button type="button" class="button" data-f="vprend">${esc(T('Suivre cette version'))}</button><button type="button" class="button secondary" data-f="vnon">${esc(T('Garder l’ancienne'))}</button></div></div>`; $('vr').scrollIntoView({block: 'nearest'});
    }
    async function prendreVersion() {
        const {R, un, about, raw, C, f} = D.nv, chg = new Map(C.changees.map(z => [z.a, z])), moves = [], had = k => !!(D.st[k] && Object.keys(D.st[k]).length); for (const [a, b] of C.paires) if (had(a.key)) moves.push({from: a.key, to: b.key, maj: chg.has(a) ? 1 : 0}); D.libres.forEach(l => { if (M().find(R.model, l.ou.map(X.txt).join(' '), 1).length || l.ou.some(a => M().find(R.model, X.txt(a), 1).length)) moves.push({from: l.key, to: l.key, maj: 0}); }); const neuf = new Set(raw.map(x => x.key)); D.fant.forEach(x => { if (neuf.has(x.key) && !moves.some(m => m.to === x.key)) moves.push({from: x.key, to: x.key, maj: 0}); });
        const say = n => T(n ? 'Version {v} suivie. À revoir : {n}.' : 'Version {v} suivie.', {v: about.version || T('nouvelle'), n: pl(n, 'info déjà prise', 'infos déjà prises')});
        if (D.demo) { const old = {...D}, st = {}, rows = []; for (const [a, b] of C.paires) { const s = D.st[a.key]; if (!s) continue; const c = chg.has(a); st[b.key] = !c ? s : s.s === 'pris' ? {...s, maj: 1} : {...s, s: ''}; } for (const a of C.retirees) if (sx(a).s === 'pris') { st[a.key] = sx(a); rows.push({key: a.key, kind: a.s, title: titre(a), phrase: X.phraseDe(a), orphan: 1, degree: a.deg, file_page: a.u}); } Object.assign(D, {model: R.model, pdf: null, ...un, about, st, rows, libres: [], vues: new Set(), sel: null, pass: null, page: 1, q: 'reste', ch: undefined, lis: false, nv: null, doc: {...D.doc, title: about.titre, version: about.version, doc_date: about.date || ''}}); X.batir(); X.liste('reste'); D.sel = D.list[0]?.key || null; D.page = D.list[0]?.u || 1; $('vr').innerHTML = ''; X.draw(); return undoToast(say(Object.values(st).filter(s => s.maj).length), async () => { const chez = D.home; Object.assign(D, old, {home: chez}); if (!chez) { X.relier(); X.draw(); } }); }
        await X.flush(); const ids = f.pdf ? {media_id: f.same.media_id || await X.upload(f.file, D.doc.source_id)} : {textdoc_id: await X.garderTexte(f)}, id = D.doc.id; let RR = R; if (!f.pdf) { RR = X.readText((await api('textdoc', {id: ids.textdoc_id})).data); }
        const g = await post({op: 'version', id, ...ids, finger: f.finger, file_name: f.file.name, title: court(about.titre || D.doc.title, 400), version: about.version || '', doc_date: about.date || '', unit: un.unit, pages: un.n, words: about.mots || 0, total: raw.length, moves}); X.installer(RR, g.doc, g.items); X.accueilFiche(); X.liste('reste'); D.sel = D.list[0]?.key || null; D.page = D.list[0]?.u || 1; D.step = 3; X.draw();
        undoToast(say(Object.values(D.st).filter(s => s.maj).length), async () => { await X.flush(); await post({op: 'version_back', id}); if (D.home) return X.home(); await X.openDoc(id, {fresh: 1, step: 3}); });
    }
    async function versionAvant() { const id = D.doc.id; await X.flush(); await post({op: 'version_back', id}); await X.openDoc(id, {fresh: 1, step: 3}); toast(T('Tu es revenu à la version d’avant.')); }

    /* ═════════ copier, menu ═════════ */
    async function copier(txt, dit) { const a = $('copie'); a.value = txt; try { await navigator.clipboard.writeText(txt); a.hidden = true; toast(dit, 'success'); } catch (_) { a.hidden = false; a.focus(); a.select(); toast(T('Ton navigateur ne veut pas copier tout seul : le texte est en bas, sélectionné.')); } }
    function suiviTexte() { const l = [X.source(), D.doc.investigation?.title || D.enq || '', '']; for (const [k, , t, f] of TUI) { const L = D.all.filter(f); if (!L.length || k === 'encore') continue; l.push(`${T(t).toUpperCase()} (${L.length})`); L.forEach(x => l.push(`- ${court(titre(x), 300)} (${wh(x.u)})${sx(x).s === 'pris' ? ' → ' + X.ouDit(x) : ''}${sx(x).et ? ' → ' + T(ETAT[sx(x).et]) : ''}`)); l.push(''); } return l.join('\n'); }
    X.suiviTexte = suiviTexte;
    function menuDocument(b) { const d = D.doc, ro = RO(); UI().menuAt(b, [...(D.step === 2 && !ro ? [{icon: '🏁', label: T('Le début : par où commencer'), run: () => X.aller(1)}, {icon: '📊', label: T('Voir le suivi'), run: () => X.aller(3)}, {icon: '🧺', label: T('Voir l’enquête'), run: () => X.aller(4)}, {icon: '⚙️', label: T('Réglages'), run: () => { X.reglOpen = true; X.reglages(); $('regl')?.scrollIntoView({block: 'start'}); }}, '-'] : []), {icon: '📄', label: T('Ouvrir le document d’origine'), run: () => X.original(d)}, ...(d.person ? [{icon: '👤', label: T('Ouvrir la fiche de {n}', {n: d.person.name}), run: () => F2.leadouvre()}] : []), ...(d.investigation ? [{icon: '🕵️', label: T('Ouvrir l’enquête'), run: () => F2.enqouvre()}] : []), {icon: '📋', label: T('Copier le suivi'), run: () => F2.cop()}, ...(ro ? [] : [{icon: '⤒', label: T('Donner la nouvelle version'), run: () => { X.aller(3); setTimeout(choisirVersion, 50); }}, '-', {icon: '🗑', label: T('Oublier ce document…'), danger: true, run: () => X.oublier(d)}])], {title: court(d.title, 60)}); }
    /** « Tout un registre » a déjà des fichiers donnés, pas encore gardés : on demande avant de les remplacer */
    const enCours = () => new Promise(res => { let oui = false; const d = ext.openDialog({eyebrow: '📚 ' + T('Tout un registre'), title: T('Remplacer le registre en cours ?'), body: `<p>${esc(T('Dans « Tout un registre », tu as donné des fichiers qui ne sont pas encore gardés. Cette liste prendrait leur place.'))}</p>`, submitLabel: T('Remplacer'), onSubmit: () => { oui = true; return true; }}); d.addEventListener('close', () => res(oui), {once: true}); });
    /** une longue liste de noms : elle se vérifie dans « Tout un registre », avec sa page */
    async function registre(x) {
        const all = M().lignes(D.model, x), sous = all.map(b => M().sousTitre(D.model, x, b)), titres = new Set(sous.filter(Boolean)).size > 1, head = (all[0]?.head || []).map((h, i) => h || T('Colonne {n}', {n: i + 1}));
        if (!all.length) return toast(T('Je ne retrouve pas cette liste.'), 'error'); if (D.demo) return toast(T('Dans l’app, cette liste s’ouvre dans « Tout un registre ».'));
        await X.flush(); const R = ext.registreEntier?.R; if (R?.src === 'mine' && (R.L.length || R.files.length) && !await enCours()) return;
        const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`, page = T('Page du document'), csv = [[...head, ...(titres ? [T('Sous le titre')] : []), page], ...all.map((b, k) => [...head.map((_, i) => b.cells[i]?.text), ...(titres ? [sous[k]] : []), wh(b.u)])].map(l => l.map(q).join(';')).join('\r\n'), nom = court(x.titre || D.doc.title, 80).replace(/[\\/:*?"<>|]+/g, ' ').trim() || T('liste'), d = D.doc;
        ext.rangerTrouve.open('registre', {fichiers: [new File(['\ufeff' + csv], nom + '.csv', {type: 'text/csv'})], qui: {q: {livre: 'livre', gens: 'gens', asso: 'asso', ia: 'ia', moi: 'moi'}[d.kind] || 'livre', nom: d.author || '', titre: d.title || '', an: d.year || ''}});
    }

    /* ═════════ brancher ═════════ */
    X.bind = root => {
        root.addEventListener('click', e => {
            const b = e.target.closest('button,mark[data-go]'); if (!b || !root.contains(b)) return; const d = b.dataset; if (b.closest('[data-z="tr"]')) $('tr').hidden = true;
            if (d.f) return F2[d.f]?.(b);
            if (d.go !== undefined) { if (b.tagName === 'MARK' && String(getSelection())) return; const x = D.all[+d.go]; return X.allerA(x); }
            if (d.docGo) return X.openDoc(Number(d.docGo)); if (d.docPlus) return X.menuDoc(b, Number(d.docPlus)); if (d.pas) { const noms = 'noms' in d; X.aller(+d.pas); if (noms) root.querySelector('[data-doc-f="names"]')?.focus(); return; } if (d.lead) { const c = (D.gens.get(fold(lead())) || []).find?.(z => String(z.id) === d.lead); if (c) { lierLead(c); X.d1(); } return; }
            if (d.cand) { const x = cur(), s = lireCarte(x), all = [...D.gens.values()].flat().filter(Boolean), c = all.find(z => String(z.id) === d.cand) || [...D.fiches.values()].flatMap(f => f?.kids || []).find(z => String(z.id) === d.cand); if (!c) return; if (x.s !== 'gens' && sujet(x).lead) { lierLead(c); D.st[x.key] = s; } else { s.person = {id: c.id, name: c.name}; if (x.s === 'gens') s.fiche = 'lien'; poser(x, s, {}); } return X.carte(); }
            if (d.pl !== undefined) { D.place = +d.pl; D.page = B(cur().ou[D.place].b).u; const s = RO() ? null : lireCarte(cur()); if (s) D.st[cur().key] = s; X.carte(); return X.page(); }
            if (d.voir) { D.page = +d.voir; return X.page(); } if (d.pg) { D.page += +d.pg; return X.page(); } if (d.dz) { D.zoom = Math.min(3, Math.max(.6, D.zoom * (d.dz === '+' ? 1.25 : .8))); return X.page(); } if (d.tui) { D.tui = d.tui; D.maxS = 300; return X.d3(); }
            if (d.page) { D.page = +d.page; D.pass = null; const x = RO() ? D.all.find(z => z.u === D.page) : D.all.filter(z => z.u === D.page && X.reste(z) && !z.fant).sort((p, q) => X.rang(p) - X.rang(q))[0] || D.all.find(z => z.u === D.page); if (x) X.allerA(x); else { D.sel = null; X.aller(2); } return; }
            if (d.ouv !== undefined) return ouvrirOu(sx(D.all[+d.ouv]).open); if (d.ret !== undefined) return retirer(D.all[+d.ret]);
            if (d.filt) { D.ch = null; X.liste(d.filt); D.sel = D.list.find(x => !sx(x).s)?.key || D.list[0]?.key || null; D.pass = null; D.place = 0; D.page = cur()?.u || 1; return X.aller(2); }
            if (d.pan !== undefined) { const x = D.all[+d.pan]; return seul(async () => { const p = sx(x).pan; if (!D.demo && Array.isArray(p)) await A().api('cx_write', {}, {method: 'POST', body: {op: 'basket_remove', ids: p}}); poser(x, {...sx(x), pan: undefined}, {}); ext.connexions?.refresh?.(); X.d4(); undoToast(T('Retiré du panier'), async () => { await remettre(x); await redess(); }); })(); }
            if (d.res !== undefined) { const p = D.res[+d.res]; D.pass = {b: p.b, c: p.c, i: p.i, j: p.j, u: B(p.b).u}; D.lis = false; D.page = D.pass.u; if (D.step !== 2) return X.aller(2); X.carte(); X.lignes(); return X.page(); }
            if (d.sous) { D.newd = Number(d.sous); return X.dossiers(); } if (d.dosouv) { X.flush(); return DP()?.open?.(Number(d.dosouv)); } if (d.dosplus) return menuDossier(b, Number(d.dosplus));
        });
        root.addEventListener('change', e => {
            const t = e.target, d = t.dataset, x = cur();
            if (d.z === 'in') { const f = t.files[0]; t.value = ''; return X.recevoir(f, X.ctx || {}); } if (d.z === 'in2') { const f = t.files[0]; t.value = ''; return versionFichier(f); }
            if (d.z === 'q') { const E = /^(pris|doute|non|panier)$/, de = E.test(D.q), vers = E.test(t.value); if (vers && !de) { D.ch0 = D.ch; D.ch = null; } else if (de && !vers) D.ch = D.ch0 ?? null; /* ce que tu as déjà trié se regarde dans tout le document ; en revenant, ton chapitre */ X.liste(t.value); D.sel = D.list[0]?.key || null; D.pass = null; D.place = 0; D.page = cur()?.u || D.page; return X.d2(); }
            if (d.z === 'pg') { const v = parseInt(t.value.replace(/\D+/g, ''), 10); if (v) D.page = /garde/i.test(t.value) ? v : v + X.p1() - 1; X.page(); t.value = t.dataset.mis = X.num(D.page); return; }
            if (t.name === 'dlu-qui') return F2.qui(t); if (d.l !== undefined || d.lv !== undefined) { if (x && !RO()) poser(x, lireCarte(x), {}); return; }
            if (d.k && x && !RO()) { const s = lireCarte(x); if (d.k === 'avec' && t.value === 'autre') { picker({title: T('Avec qui ?')}).then(p => { if (p?.id) { s.avecP = {id: Number(p.id), name: p.title || p.name || p.label || ''}; s.avec = 'autre'; } else { s.avec = undefined; s.avecP = undefined; } poser(x, s, {}); if (cur() === x) X.carte(); }); return; } if (d.k === 'avec') s.avecP = undefined; if (d.k === 'com') { D.com = s.com; if (D.comNom !== s.com) D.comId = 0; } poser(x, s, {dest: s.dest || ''}); if (/^(dest|fiche|type|lieu|avec|acte)$/.test(d.k)) X.apres(() => { if (cur() === x) rafraichir(); }); return; }
            if (d.v !== undefined && x && !RO()) { const s = lireCarte(x); poser(x, s, {}); if (x.s === 'gens' && x.F[+d.v]?.k === 'qui') { const [f, l] = couper(titre(x, {...s, first: undefined, last: undefined})), a = $('carte').querySelector('[data-k="first"]'), b = $('carte').querySelector('[data-k="last"]'); if (a) a.value = f; if (b) b.value = l; } if (x.F[+d.v]?.k === 'date') X.deja2(x); return; }
            if (d.dd !== undefined || t.name === 'dlu-ch') { if (!x) return; poser(x, lireCarte(x), {}); const m = $('carte').querySelector('.dlu-go small'); if (m) m.textContent = X.vers(x, sx(x), dest(x)); return; }
            if (d.rech !== undefined) { const y = D.all[+d.rech], av = photo([y]); X.suivre(y, t.value); return dire(T('{e} : {d}', {e: T('« {name} »', {name: court(titre(y), 40)}), d: T(ETAT[t.value]).toLowerCase()}), av); }
            if (d.c !== undefined) { const k = D.all[+d.c].key; if (t.checked) D.coches.add(k); else D.coches.delete(k); return X.lignes(); }
            if (d.docF) return champDoc(d.docF, t); if (d.o) return reglage(d.o, t.type === 'checkbox' ? t.checked : t.value); if (d.sorte) { const s = new Set(X.O.sans); if (t.checked) s.delete(d.sorte); else s.add(d.sorte); return reglage('sans', [...s]); } if (t.name === 'dlu-couleur' || t.closest?.('.dlu-regl') && t.type === 'color') return reglage('couleur', t.value.slice(0, 7));
        });
        root.addEventListener('input', e => { const t = e.target, d = t.dataset; if (d.z === 'cher') return X.fouiller(t.value); if (d.z === 'chdoc') return X.lister(t.value); if (d.z === 'ia') { D.iaTxt = t.value; return; } if (d.v !== undefined && cur()) { const s = $('carte').querySelector(`[data-dit="${d.v}"]`); if (s) s.hidden = t.value === String(cur().F[+d.v].v); } if (d.lv !== undefined && cur()?.liste) { const s = $('carte').querySelector(`[data-ditl="${d.lv}"]`); if (s) s.hidden = t.value === cur().liste[+d.lv].v; } if (t.name === 'dlu-couleur' && /^#[0-9a-f]{6}/i.test(t.value)) { $('vue')?.style.setProperty('--dlu-c', t.value.slice(0, 7)); $('carte')?.style.setProperty('--dlu-c', t.value.slice(0, 7)); } });
        root.addEventListener('focusout', e => { const t = e.target; if (t.dataset?.docF && t.isConnected && !RO()) champDoc(t.dataset.docF, t); }); // un champ redessiné pendant que tu tapais : gardé quand même
        root.addEventListener('keydown', e => { if (e.key === 'Escape' && $('tr') && !$('tr').hidden) { $('tr').hidden = true; e.stopPropagation(); } if (e.key === 'Enter' && e.target.closest('.dlu-new') && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.closest('.dlu-new').querySelector('[data-f]').click(); } });
        for (const n of ['dragover', 'dragleave', 'drop']) root.addEventListener(n, e => { const z = e.target.closest?.('[data-z="depot"]'); if (!z || !e.dataTransfer?.types?.includes?.('Files')) return; e.preventDefault(); e.stopPropagation(); z.classList.toggle('on', n === 'dragover'); if (n === 'drop') X.recevoir(e.dataTransfer.files[0], X.ctx || {}); });
    };
    function menuDossier(b, id) { const f = (D.arbre || []).find(z => z.id === id); if (!f) return; if (!D.demo && DP()?.core?.folderMenu) return DP().core.folderMenu(id, b); UI().menuAt(b, [{icon: '✎', label: T('Renommer'), run: () => { const d = ext.openDialog({eyebrow: '📁', title: T('Renommer le dossier'), body: `<label>${esc(T('Nom du dossier'))}<input type="text" name="n" value="${esc(f.name)}" maxlength="80"></label>`, onSubmit: form => { f.name = form.elements.n.value.trim() || f.name; X.chargerDos().then(X.dossiers); }}); d.querySelector('input').select(); }}, ...(f.parent ? [{icon: '🗑', label: T('Supprimer'), danger: true, run: () => { const old = D.arbre.map(z => ({...z})), av = photo(D.all.filter(x => sx(x).dos || sx(x).it?.folders)); D.arbre = D.arbre.filter(z => z.id !== id); D.arbre.forEach(z => { if (z.parent === id) z.parent = f.parent; }); D.all.forEach(x => { const s = sx(x), l = s.it?.folders; if (l?.includes(id)) D.st[x.key] = {...s, dos: [...new Set(l.map(z => (z === id ? f.parent : z)))], it: {...s.it, folders: [...new Set(l.map(z => (z === id ? f.parent : z)))]}}; }); X.chargerDos().then(X.dossiers); undoToast(T('Dossier « {n} » supprimé. Les personnes sont remontées d’un cran.', {n: f.name}), async () => { D.arbre = old; av.forEach(([k, s]) => { if (s) D.st[k] = s; }); await redess(); }); }}] : [])], {title: `📁 ${f.name}`}); }
    /** étape 1 : tu corriges ce qu'on sait du document */
    function champDoc(k, t) { const d = D.doc, v = k === 'page_one' ? +t.value || 1 : t.value.trim(); if (String(d[k] ?? '') === String(v)) return; if (k === 'title' && !v) { t.value = d.title; return; } d[k] = v; if (/^(kind|names|lead_name)$/.test(k)) { if (k === 'kind' && v !== 'livre') d.page_one = 1; if (k === 'lead_name') D.gens.delete(fold(v)); return relire({[k]: v, ...(k === 'kind' ? {page_one: d.page_one} : {})}); } X.save({[k]: v}); X.apres(() => { if (D.doc === d) X.draw(); }); }
    function reglage(k, v) { if (k === 'phrases') v = String(v) === 'true'; if (k === 'grand') v = +v; X.setO({[k]: v}); if (/^(titres|colonnes)$/.test(k) && D.pages && !D.demo) return void X.relirePages(); if (/^(grand|phrases|sans|anonyme|ordre)$/.test(k)) { if (k !== 'ordre') X.batir(); X.liste(D.q); if (!cur()) D.sel = D.list[0]?.key || null; } X.draw(); }

    /* une seule fois pour la page : sélectionner un passage, fermer la liste des mots trouvés */
    let sel = 0; document.addEventListener('selectionchange', () => { clearTimeout(sel); sel = setTimeout(() => { const vue = $('vue'); if (!vue || D.step !== 2 || RO() || !X.root?.isConnected || D.home) return; const s = getSelection(), t = String(s).trim(), dans = s.rangeCount && vue.contains(s.getRangeAt(0).commonAncestorContainer); if (dans && t.length > 1 && t.length < 3000) { D.pris = t; X.sous(); } else if (D.pris && !t) setTimeout(() => { if (!String(getSelection()).trim()) { D.pris = ''; X.sous(); } }, 350); }, 180); });
    document.addEventListener('click', e => { const tr = X.root?.isConnected && $('tr'); if (tr && !tr.hidden && !e.target.closest?.('[data-z="tr"],[data-z="cher"]')) tr.hidden = true; });
    // ce que tu changes ailleurs dans l'app (une fiche, un dossier) : la prochaine carte relit
    window.addEventListener('lcnda:data-changed', e => { if (e.detail?.action === 'dlu_write' || !D.model) return; D.fiches?.clear?.(); D.checks?.clear?.(); });
    Object.assign(X, {couper, sujet, cible, lieuDe, lieuxDe, itDe, envoyer, defaire, choisirFiche, comparer, versionFichier, prendrePassage, lireIA, libre, vivant, conjoint});
    Object.assign(X, {cible, ficheDe, sujet, dflt0, poser, dire, seul, itDe, envoyer, avant: photo}); // pour -d.js : de qui parle une info
    Object.assign(X, {candidats, types, lierLead, rafraichir, picker, chargerFiche, oublierFiche}); // pour -f.js : les gens d'un tableau, un ménage
})();
