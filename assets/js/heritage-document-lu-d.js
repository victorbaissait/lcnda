/* LCNDA — 📄 « Un document » : de qui parle une info, quand la phrase ne le dit pas. L'app ne devine jamais : elle demande
 * (« C'est lui », « Quelqu'un d'autre… », « Un repère d'histoire » dans la frise de l'enquête, sur aucune fiche), et la même réponse
 * peut servir à tout un tableau. Un homonyme est signalé, plusieurs métiers se cochent un par un.
 * La règle qui lit qui est nommé : app-document-lu-core.js (quiDe) ; la carte : -b.js ; ce qui range : -c.js. */
(function () {
    'use strict';
    const X = window.LCNDA_EXT.documentLu, {M, T, esc, RO, nb, court, D, sx, B, wh, $, toast, lead, dest} = X;
    const fold = s => M().fold(s), cur = X.cur, memeNom = (a, b) => M().memeNom(a, b), SORTE = /^(date|acte)$/;

    /* ═════════ de qui parle-t-elle ? ═════════ */
    const poseLa = (x, s) => !!x && !x.fant && SORTE.test(x.s) && !s.person && !s.lead && !s.nomme && (q => !!(q.il || q.repere))(X.quide(x));
    /** la question est posée, et tu n'as pas encore répondu : rien ne part sur une fiche avant */
    const aDire = X.aDire = (x, s = sx(x)) => poseLa(x, s) && X.grp(dest(x, s)) === 'Sa fiche';
    /** la question, à la place de « Sur quelle fiche ? » ; '' quand la phrase dit déjà qui c'est */
    X.quiHtml = (x, s, k) => {
        if (!poseLa(x, s) || X.grp(k) !== 'Sa fiche' && k !== (x.s === 'date' ? 'repere' : 'doc')) return ''; const q = X.quide(x), n = lead(), autres = [...new Set(q.autres || [])].filter(z => !n || !memeNom(z, n)).slice(0, 4), ici = k === 'repere' ? 'rep' : k === 'doc' ? 'doc' : '';
        const dit = q.deux ? T('Plusieurs personnes de ce document portent ce nom : dis laquelle.') : q.titre ? T('Cette phrase ne le nomme pas. Le titre au-dessus dit « {t} ».', {t: court(q.titre, 70)}) : q.repere ? T('Personne de ta famille n’est nommé dans cette phrase.') : T('Cette phrase ne dit pas clairement de qui il s’agit.');
        const li = (v, i, t, p) => `<label><input type="radio" name="dlu-qui" value="${esc(v)}"${v === ici ? ' checked' : ''}> <span>${i} ${esc(t)}${p ? `<small>${esc(p)}</small>` : ''}</span></label>`;
        const rep = x.s === 'acte' ? li('doc', '📄', T('Personne de ma famille'), T('dans l’enquête, comme document')) : x.ty === 'age' ? '' : li('rep', '🕰', T('Un repère d’histoire'), T('dans la frise de l’enquête, sur aucune fiche')), moi = n ? li('moi', '👤', T('C’est {n}', {n}), T('sur sa fiche')) : '';
        return `<fieldset class="dlu-qui" data-z="qui"><legend>${esc(T('De qui parle-t-elle ?'))}</legend><p>${esc(dit)}</p>${q.repere ? rep + moi : moi}${autres.map(z => li('n:' + z, '👤', z, T('sur une autre fiche'))).join('')}${li('autre', '👥', T('Quelqu’un d’autre…'))}${q.repere ? '' : rep}</fieldset>`;
    };
    /** les autres lignes du même tableau (ou de la même partie) qui attendent la même réponse */
    const partie = x => { const b = x.ou[0] && B(x.ou[0].b); return !b ? '' : `${b.t === 'tr' ? 'tr|' + b.head.join('|') : 'p'}|${b.sect.at(-1) ?? ''}`; };
    const memes = X.memes = x => { const p = partie(x), q = X.quide(x); return !p || !SORTE.test(x.s) || !(q.il || q.repere) ? [] : D.all.filter(y => y !== x && y.s === x.s && (y.ty === 'age') === (x.ty === 'age') && X.reste(y) && partie(y) === p && poseLa(y, sx(y)) && !!X.quide(y).repere === !!q.repere); };
    X.memesHtml = (x, s) => { if (RO() || !(s.lead || s.nomme || s.person)) return ''; const L = memes(x); return L.length ? `<p class="dlu-row"><button type="button" class="button secondary small" data-f="memes">${esc(T(B(x.ou[0].b).t === 'tr' ? 'Même réponse pour les autres lignes de ce tableau : {n}' : 'Même réponse pour les autres phrases de cette partie : {n}', {n: nb(L.length)}))}</button></p>` : ''; };
    /** l'homonyme : ce que le document en dit, et où */
    X.pasHtml = (x, s) => {
        const q = X.quide(x); if (!q.pas || s.lead || x.fant) return ''; const p = x.pas || {}, a = (p.ou || []).find(a => B(a.b)), u = a && B(a.b).u;
        return `<p class="dlu-al"><span>⛔ ${esc(T('À ne pas confondre.'))}</span> <span>${esc(lead() ? T('Le document dit que « {a} » n’est pas {b}.', {a: q.nom, b: lead()}) : T('Le document signale un homonyme : « {a} ».', {a: q.nom}))}${u ? ' ' + esc(T('C’est écrit ici : {p}.', {p: wh(u)})) : ''}</span></p>`;
    };
    /* ═════════ plusieurs métiers, un par un ═════════ */
    X.listeHtml = (x, s) => {
        if (!x.liste) return ''; const c = X.cible(x, s), f = c?.id > 0 ? X.ficheDe(c.id) : null, dits = f ? [f.person?.occupation, ...(f.events || []).filter(e => /OCCU/.test(e.gedcom_tag || e.tag || '')).map(e => e.text || e.description || e.title)].filter(Boolean).flatMap(t => String(t).split(/\s*[,;\n]\s*/)).map(fold) : [];
        return `<fieldset class="dlu-qui w"><legend>${esc(T('{t} : à cocher un par un', {t: x.titre}))}</legend>${x.liste.map((g, i) => { const v = s.lv?.[i] ?? g.v; return `<div class="dlu-met"><input type="checkbox" data-l="${i}" aria-label="${esc(v)}"${(s.lno || []).includes(i) ? '' : ' checked'}><span><input type="text" data-lv="${i}" value="${esc(v)}" aria-label="${esc(T('{t}, ligne {n}', {t: x.titre, n: i + 1}))}" autocomplete="off">${g.date ? `<small>${esc(g.date)}</small>` : ''}<small class="ch" data-ditl="${i}"${v === g.v ? ' hidden' : ''}>${esc(T('changé par toi. Le document écrit : « {t} »', {t: court(g.v, 70)}))}</small>${dits.includes(fold(v)) ? `<small>${esc(T('déjà sur sa fiche : seule la source est ajoutée'))}</small>` : ''}</span></div>`; }).join('')}</fieldset>`;
    };
    /** ce que fait le bouton bleu, en clair */
    X.verbe = (x, s, k) => (k === 'repere' ? T('Ranger comme repère') : x.liste && X.grp(k) === 'Sa fiche' ? T('Ajouter ce qui est coché') : !s.lead && X.grp(k) === 'Sa fiche' && X.quide(x).pas ? T('C’est juste, chez {n}', {n: court(X.quide(x).nom, 40)}) : T('C’est juste, je l’ajoute'));

    /** un acte : qui y est nommé, et les autres pages qui en parlent */
    X.acteHtml = x => {
        if (x.s !== 'acte' || x.fant) return ''; const ici = new Set(x.ou.map(a => B(a.b)?.u)), P = [...new Set((x.cites || []).map(a => B(a.b)?.u))].filter(u => u && !ici.has(u)).sort((a, b) => a - b), N = x.nommes || [];
        return `${N.length ? `<p class="dlu-src"><b>${esc(T('Qui y est nommé :'))}</b> ${esc(N.slice(0, 12).join(', '))}${N.length > 12 ? '…' : ''}</p>` : ''}${P.length ? `<p class="dlu-src"><b>${esc(T('On en parle aussi :'))}</b> ${P.slice(0, 14).map(u => `<button type="button" class="dlu-p" data-voir="${u}">${esc(wh(u))}</button>`).join(' ')}${P.length > 14 ? ' …' : ''}</p>` : ''}`;
    };

    /* ═════════ les gestes ═════════ */
    const fiche = x => (x.s === 'acte' ? 'acte' : x.ty === 'age' ? 'info' : 'evt');
    Object.assign(X.F2, {
        async qui(t) {
            const x = cur(), v = t.value; if (!x || RO()) return; const avant = D.st[x.key], s = {...X.lireCarte(x), lead: undefined, nomme: undefined, person: undefined}; s.dest = v === 'rep' ? 'repere' : v === 'doc' ? 'doc' : fiche(x);
            if (v === 'autre') { D.st[x.key] = s; X.carte(); await X.F2.fiche(); if (!sx(x).person) { if (avant) D.st[x.key] = avant; else delete D.st[x.key]; } if (cur() === x) X.carte(); return; }
            if (v === 'moi') s.lead = 1; else if (v.startsWith('n:')) s.nomme = v.slice(2); if (s.dest === X.dflt0(x)) s.dest = undefined; X.poser(x, s, {dest: s.dest || ''}); X.carte(); $('carte')?.querySelector('[data-f="pris"]')?.focus({preventScroll: true});
        },
        /** revenir à la question */
        requi() { const x = cur(); if (!x) return; X.poser(x, {...X.lireCarte(x), lead: undefined, nomme: undefined, person: undefined, dest: undefined}, {dest: ''}); X.carte(); },
        memes() {
            const x = cur(); if (!x) return; const s = sx(x), L = memes(x); if (!L.length) return; const av = X.avant(L);
            for (const y of L) X.poser(y, {...sx(y), lead: s.lead, nomme: s.nomme, person: s.person, dest: s.dest}, {dest: s.dest || ''}); X.dire(T('Même réponse gardée pour les autres lignes : {n}', {n: nb(L.length)}), av); X.d2();
        },
        /** les repères d'histoire de la liste, d'un seul geste (repris de même par « ↶ Annuler ») */
        lotrep: X.seul(async () => {
            const Z = []; for (const x of D.list.filter(x => X.reste(x) && dest(x) === 'repere').slice(0, 500)) { const s = sx(x), it = await X.itDe(x, s); if (!it) return; Z.push({x, s, it}); } if (!Z.length) return;
            const r = await X.envoyer(Z); X.dire(T('Rangés dans la frise de l’enquête : {n}', {n: nb(r.taken.length)}), r.prev, r.made); if (r.refused?.length) toast(r.refused[0].error, 'error'); X.d2();
        }),
    });
    /** « Ajouter » sans avoir répondu : la question s'allume, rien ne part */
    X.demande = x => { const m = $('carte')?.querySelector('[data-z="meme"]'); if (m) { m.classList.add('att'); m.scrollIntoView({block: 'nearest'}); m.querySelector('button')?.focus({preventScroll: true}); toast(T('« {n} » : dis si c’est une fiche que tu as déjà.', {n: X.titre(x, X.lireCarte(x))})); return true; } const f = $('carte')?.querySelector('.dlu-qui[data-z="qui"]'); if (!f || !aDire(x, X.lireCarte(x))) return false; f.classList.add('att'); f.scrollIntoView({block: 'nearest'}); f.querySelector('input')?.focus({preventScroll: true}); toast(T('Dis d’abord de qui parle cette phrase.')); return true; };
})();
