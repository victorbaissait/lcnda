/* 📄 Un document : deux versions du même document (moteur, sans écran ; app-document-lu-core.js l'appelle, l'écran est heritage-document-lu-i.js).
 *
 *   comparer(A, B, o)  les propositions de l'ancienne version (A) et de la nouvelle (B) :
 *                      neuves     ce qui n'était pas dans l'ancienne ;
 *                      changees   [{a, b, d: [[ce que dit la nouvelle, ce que disait l'ancienne]…], deg, plus, moins, par}] (plus, moins : les lignes d'un tableau ;
 *                                 par : le fait lui-même, quand il est devenu la carte de quelqu'un) ;
 *                      retirees   ce que la nouvelle ne dit plus ;
 *                      pareilles  combien n'ont pas changé ; petites : parmi elles, celles dont seul un renvoi ou un rang a bougé (« chapitre 3 » devenu « chapitre 4 ») ;
 *                      paires     [[a, b]…] toutes celles qui se suivent d'une version à l'autre : ce que tu avais décidé suit.
 *                      o = {A, B} : les deux textes lus (pour comparer les lignes des tableaux). pas(A, B, o) : la même chose, par petits pas (l'écran ne se fige jamais) ;
 *   ecart(a, b)        les deux textes, ramenés à l'endroit où ils diffèrent ;
 *   empreinte(clé)     une marque courte, gardée avec le document pour retrouver ce qui était nouveau.
 *
 * Deux lignes se suivent quand elles parlent de la même chose : même cote, même numéro d'acte, même date, mêmes mots. Une personne ne suit que le même nom :
 * l'app ne décide jamais seule que deux noms sont une personne. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make; else root.LCNDA_DOC_VERSION = make; })(typeof window === 'undefined' ? globalThis : window, function (M) {
    'use strict';
    const {fold, dates} = M;
    /** un renvoi change de numéro quand un chapitre s'ajoute : il ne dit rien de nouveau */
    const N1 = '(?:\\d{1,4}|[A-Z](?!\\p{L}))', RENVOI = new RegExp(`(?<!\\p{L})(?:chapitres?|chap\\.?|ch\\.|annexes?|sections?|parties?|pages?|pp?\\.|lettres?|tableaux?|figures?|fig\\.)\\s?(?:n[°o]s?\\s?)?${N1}(?:\\s?(?:,|et|à|-|–)\\s?${N1}){0,12}(?!\\p{L})`, 'giu');
    const RANG = /^(?:ordre|priorites?|n|no|numero|rang)$/, VIDES = new Set('les des une dans pour par sur avec aux son ses est sont que qui pas plus cette ces leur leurs elle ils elles etre ete fait comme mais tout tous toute toutes encore chez entre depuis sans sous'.split(' '));
    const nu = s => fold(String(s ?? '').replace(RENVOI, ' ').replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, '$1')), titreNu = x => nu(String(x.titre || '').replace(/^\s*P\.?\s?\d{1,3}(?:\s?(?:et|à|,)\s?P?\d{1,3})*\s?[.:–—-]\s*/u, ''));
    /** ce qu'une proposition affirme, champ par champ (sa preuve et sa phrase n'en font pas partie) */
    const champs = x => (x.s === 'gens' ? [...((x.av || x).faits || []) /* « Qui est qui » a pu réunir plusieurs cartes : celle du document seul */.map(f => ({k: f.ty || 'note', nom: f.nom || '', v: f.v})), ...x.F.filter(F => F.k === 'qui')] : x.F.filter(F => !/^(?:phrase|preuve|type|prenom|nom)$/.test(F.k) || F.k === 'nom' && x.s === 'nom')).filter(F => String(F.v ?? '').trim());
    const jour = x => { const F = x.F.find(F => F.k === 'date'), d = F && dates(String(F.v || ''))[0]; return d ? {y: d.y, m: d.m, d: d.d} : null; };
    /** deux dates qui ne peuvent pas être la même : « 1843 » et « février 1843 » le peuvent */
    const autreJour = (a, b) => !!a && !!b && (a.y && b.y && a.y !== b.y || a.m && b.m && a.m !== b.m || a.d && b.d && a.d !== b.d);
    const serre = s => fold(s).replace(/ /g, ''), coteDe = x => x.cc || serre(x.F.find(F => F.k === 'cote')?.v || '') || '';
    const MOTS = s => [...new Set(s.split(' '))].filter(w => (w.length > 2 || /\d/.test(w)) && !VIDES.has(w));

    /** les lignes d'un tableau, ou d'une grande liste : leur texte, sans la colonne qui donne leur rang */
    function* lignes(m, x) {
        const L = []; for (const b of (x.s === 'tableau' ? (x.T?.lignes || []).map(i => m.blocks[i]) : M.lignes(m, x)).filter(Boolean)) { const C = b.cells ? b.cells.filter((c, k) => !RANG.test(fold(b.head?.[k] || ''))).map(c => c.text) : [b.text], N = C.map(nu); L.push({t: C.filter(Boolean).join(' · '), N, s: N.join('·')}); if (!(L.length % 400)) yield; }
        return L;
    }
    /** deux tableaux, ligne à ligne : les pareilles s'en vont ; celles qui commencent pareil (le même nom, la même date) sont une seule ligne, qui a changé → {plus, moins, autres, ex: [[avant, après]…]} */
    function rangs(A, B) {
        const P = []; const passe = k => { const m = new Map(), pris = new Set(), R = []; for (const l of A) { const c = k(l); if (c) (m.get(c) || m.set(c, []).get(c)).push(l); } for (const l of B) { const c = k(l), q = c && m.get(c)?.shift(); if (!q) { R.push(l); continue; } pris.add(q); if (q.s !== l.s) P.push([q.t, l.t]); } A = A.filter(l => !pris.has(l)); B = R; };
        passe(l => l.s); if (A.length && B.length) { passe(l => (l.N.length > 2 ? l.N.slice(0, 2).join('·') : '')); passe(l => (l.N.length > 2 && l.s.length - l.N[0].length > 14 ? l.N.slice(1).join('·') : '')); passe(l => l.N[0]); passe(l => (l.s.length > 24 ? l.s.slice(0, 22) : '')); }
        return {plus: B.length, moins: A.length, autres: P.length, ex: [...P.slice(0, 8), ...B.slice(0, 8).map(l => ['', l.t]), ...A.slice(0, 8).map(l => [l.t, ''])].slice(0, 8)};
    }

    /** champ par champ : le même nom d'abord ; une colonne renommée, si elle dit la même chose ; puis le seul champ de cette sorte. Un champ qui a disparu est donné vide */
    const DIVERS = /^(?:qui|note|doc|n\d+|val\d*)$/;
    function ecarts(P, Q, x) {
        const R = [...P], prend = ok => { const i = R.findIndex(ok); return i < 0 ? null : R.splice(i, 1)[0]; }, nom = F => F.k + '|' + fold(F.nom || ''), L = Q.map(F => [F, prend(G => nom(G) === nom(F) && nu(G.v) === nu(F.v))]), reste = f => { for (const z of L) if (!z[1]) z[1] = f(z[0]); };
        reste(F => prend(G => nom(G) === nom(F))); reste(F => prend(G => nu(G.v) === nu(F.v))); if (x.s !== 'gens') reste(F => (DIVERS.test(F.k) ? null : prend(G => G.k === F.k)));
        return [...L.filter(([F, G]) => nu(F.v) !== nu(G?.v)), ...R.filter(G => nu(G.v)).map(G => [{k: G.k, nom: G.nom, v: ''}, G])];
    }

    function* pas(A, B, o = {}) {
        const out = {neuves: [], changees: [], retirees: [], pareilles: 0, petites: 0, paires: []}, chap = L => { const C = L.chap || []; return x => (x.ch === null || x.ch === undefined || x.ch < 0 ? '' : nu(String(C[x.ch]?.nom || '').replace(/^\s*(?:\d{1,3}|[A-Z])\s?[.):–—-]\s*/u, ''))); }, ca = chap(A), cb = chap(B);
        const voir = (x, c) => { const F = champs(x), t = titreNu(x) || fold(x.titre), v = F.map(f => fold(f.nom) + '=' + nu(f.v)); return {x, F, t, v: v.join('|'), ch: c(x), cote: coteDe(x), j: jour(x), n: x.ids?.[0] || '', refs: (x.refs || []).join(' '), deg: x.deg || '', M: null, pris: false}; };
        const a = [], b = []; for (const [L, l, c] of [[A, a, ca], [B, b, cb]]) for (const x of L) { l.push(voir(x, c)); if (!(l.length % 60)) yield; } const sorte = x => (x.s === 'lu' ? 'vide' : x.s), libre = L => L.filter(z => !z.pris);
        const lier = (p, q) => { p.pris = q.pris = true; out.paires.push([p.x, q.x]); q.de = p; };
        /** même repère des deux côtés : dans l'ordre, d'abord dans le même chapitre ; seul : le repère ne sert qu'à une ligne de chaque côté */
        const passe = (cle, {seul = false, ok = null} = {}) => {
            const G = new Map(), H = new Map(); for (const [L, m] of [[a, G], [b, H]]) for (const z of L) if (!z.pris) { let k = cle(z); if (!k) continue; k = sorte(z.x) + '§' + k; (m.get(k) || m.set(k, []).get(k)).push(z); }
            for (const [k, Q] of H) { const P = G.get(k); if (!P || seul && (P.length > 1 || Q.length > 1)) continue; for (const meme of [1, 0]) for (const q of Q) { if (q.pris) continue; const p = P.find(p => !p.pris && (!meme || p.ch === q.ch) && (!ok || ok(p, q))); if (p) lier(p, q); } }
        };
        const court = z => z.t.slice(0, 160), mots3 = z => MOTS(z.t).length > 2, sansConflit = (p, q) => !(p.cote && q.cote && p.cote !== q.cote) && !autreJour(p.j, q.j), etat = z => `${court(z)}§${z.v}`;
        passe(z => `${etat(z)}§${z.deg}`); // mot pour mot
        yield; passe(z => (z.x.s === 'gens' ? z.x.cle : ''));
        passe(z => (z.x.s === 'acte' && z.n ? z.n : ''), {ok: (p, q) => p.t === q.t || sansConflit(p, q)});
        passe(z => (z.x.s === 'acte' && z.cote && z.j ? `${z.cote}|${z.j.y}-${z.j.m}-${z.j.d}` : ''), {seul: true}); // les actes ont changé de numéro : la cote et la date restent
        passe(z => (z.x.s === 'gens' ? '' : z.cote && court(z) ? `${court(z)}|${z.cote}` : ''));
        yield; passe(z => (/^(?:date|nom)$/.test(z.x.s) && z.j ? `${court(z)}|${z.j.y}-${z.j.m || ''}-${z.j.d || ''}|${z.refs}` : '')); passe(z => (/^(?:date|nom)$/.test(z.x.s) && z.refs ? `${court(z)}|${z.refs}` : ''), {seul: true}); passe(z => (/^(?:date|nom)$/.test(z.x.s) && z.j ? `${court(z)}|${z.j.y}-${z.j.m || ''}-${z.j.d || ''}` : ''));
        yield; passe(z => (z.x.s === 'fait' ? `${court(z)}|${fold(z.x.pers || '')}|${nu(z.x.sous || '')}` : '')); passe(z => (z.x.s === 'fait' ? `${court(z)}|${fold(z.x.pers || '')}` : ''), {seul: true});
        passe(z => (/^(?:gens|date|nom)$/.test(z.x.s) ? '' : court(z)), {ok: sansConflit}); passe(z => (z.x.s !== 'gens' && mots3(z) ? court(z) : ''), {seul: true, ok: (p, q) => !(p.cote && q.cote && p.cote !== q.cote)}); // la date a été corrigée, la phrase est la même

        yield; // le reste : les phrases reprises avec d'autres mots. Les mots rares comptent plus ; deux cotes, ou deux dates, qui se contredisent ne vont jamais ensemble
        const df = new Map(), sac = z => (z.M ||= MOTS(z.t + ' ' + z.F.filter(F => !RANG.test(fold(F.nom || ''))).map(F => nu(String(F.v).slice(0, 700))).join(' '))), P = libre(a).filter(z => z.x.s !== 'gens'), Q = libre(b).filter(z => z.x.s !== 'gens');
        if (P.length && Q.length) {
            for (const z of [...P, ...Q]) for (const w of sac(z)) df.set(w, (df.get(w) || 0) + 1); const N = P.length + Q.length, w = m => Math.log(1 + N / df.get(m)), poids = z => (z.w ??= sac(z).reduce((s, m) => s + w(m), 0)), par = new Map(); for (const z of P) for (const m of sac(z)) if (df.get(m) <= 60) (par.get(m) || par.set(m, []).get(m)).push(z);
            yield; const S = []; let k = 0; for (const q of Q) {
                if (!(++k % 20)) yield;
                const vus = new Map(); for (const m of sac(q)) for (const p of par.get(m) || []) if (sorte(p.x) === sorte(q.x)) vus.set(p, 1); if (!vus.size) continue; const mq = new Set(sac(q)), tq = new Set(MOTS(q.t));
                for (const p of vus.keys()) {
                    if (!sansConflit(p, q)) continue; let c = 0, n = 0; for (const m of sac(p)) if (mq.has(m)) { c += w(m); n++; } if (n < 2) continue; const pp = poids(p), pq = poids(q), J = c / (pp + pq - c), K = n > 3 ? c / Math.min(pp, pq) : 0; let ct = 0, tt = 0; for (const m of MOTS(p.t)) { const x = df.has(m) ? w(m) : 1; tt += x; if (tq.has(m)) ct += x; } for (const m of tq) if (!p.t.split(' ').includes(m)) tt += df.has(m) ? w(m) : 1;
                    const s = .55 * Math.max(J, K * .82) + .45 * (tt ? ct / tt : 0) + (p.cote && p.cote === q.cote ? .12 : 0) + (p.ch && p.ch === q.ch ? .06 : 0) + (p.t.length > 48 && p.t.slice(0, 48) === q.t.slice(0, 48) ? .2 : 0); /* la même phrase, continuée autrement */ if (s >= .5) S.push([s, p, q]);
                }
            }
            S.sort((x, y) => y[0] - x[0]); for (const [, p, q] of S) if (!p.pris && !q.pris) lier(p, q);
        }

        const vue = x => x.dans === undefined && !x.lie, mots = z => (z.x.s === 'gens' ? fold(z.x.titre).split(' ') : []), noms = L => new Set(L.flatMap(mots)), entiers = L => new Set(L.map(mots).filter(m => m.length > 1).flat()), na = noms(a), nb = noms(b), ea = entiers(a), eb = entiers(b);
        /** un nom seul (« Delvaux ») n'est pas quelqu'un de nouveau quand l'autre version cite déjà un Delvaux, ou quand celle-ci cite Paul Delvaux en entier */
        const connu = (x, S, E) => { const t = fold(x.titre); return x.s === 'gens' && !!t && !t.includes(' ') && (S.has(t) || E.has(t)); };
        /** « Mère : inconnue », puis « Mère : Marie Rochebrune » : le fait est maintenant la carte de Marie, c'est elle qui porte le changement */
        const carteDe = q => b.find(z => z.x.s === 'gens' && z.x.lien && !z.de && !z.porte && z.x.ou.some(o => o.b === q.x.ou[0].b));
        for (const q of b) { const p = q.de; if (!p || !q.x.lie || !vue(p.x)) continue; const d = q.v === p.v ? [] : ecarts(p.F, q.F, q.x), g = d.length || p.deg !== q.deg ? carteDe(q) : null; if (g) { g.porte = 1; out.changees.push({a: p.x, b: g.x, par: q.x, d, deg: p.deg !== q.deg}); } }
        for (const q of b) {
            const p = q.de, x = q.x; if (q.porte) continue; if (!p) { if (!vue(x)) continue; if (connu(x, na, eb)) { out.pareilles++; out.petites++; } else out.neuves.push(x); continue; } if (!vue(x)) continue;
            const deg = p.deg !== q.deg, d = q.v === p.v ? [] : ecarts(p.F, q.F, x);
            const vrais = d.filter(([F]) => !RANG.test(fold(F.nom || ''))); const T = /^(?:tableau|releve)$/.test(x.s) && o.A && o.B ? rangs(yield* lignes(o.A, p.x), yield* lignes(o.B, x)) : null, autres = T && T.plus + T.moins + T.autres;
            if (!vrais.length && !deg && !autres) { out.pareilles++; if (d.length || champs(p.x).map(F => fold(F.v)).join('|') !== q.F.map(F => fold(F.v)).join('|')) out.petites++; continue; }
            out.changees.push({a: p.x, b: x, d: vrais, deg, ...(autres ? T : {})});
        }
        for (const p of a) if (!p.pris && vue(p.x) && !connu(p.x, nb, ea)) out.retirees.push(p.x); return out;
    }

    const comparer = (A, B, o) => { const g = pas(A, B, o); for (;;) { const r = g.next(); if (r.done) return r.value; } };

    /** « Elle travaille à l'atelier… 1868 » et « Elle travaille à l'atelier… 1871 » : seulement l'endroit qui diffère, avec quelques mots autour */
    function ecart(a, b, large = 90) {
        a = String(a ?? '').replace(/\s+/g, ' ').trim(); b = String(b ?? '').replace(/\s+/g, ' ').trim(); const coupe = (s, i) => { if (s.length <= large) return s; const d = i < 26 ? 0 : s.lastIndexOf(' ', i - 18) + 1, f = s.length - d <= large ? s.length : Math.max(s.lastIndexOf(' ', d + large), d + 20); return (d ? '…' : '') + s.slice(d, f) + (f < s.length ? '…' : ''); };
        let i = 0; const n = Math.min(a.length, b.length); while (i < n && a[i] === b[i]) i++; return [coupe(a, i), coupe(b, i)];
    }
    /** une clé peut être longue (700 signes) : sept signes suffisent pour la reconnaître */
    const empreinte = s => { let h = 0x811c9dc5; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
    return {comparer, pas, ecart, empreinte, nu};
});
