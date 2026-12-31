/* LCNDA — 📄 « Un document » : ses chapitres (l'essentiel d'abord, la liste à gauche, ce que tu laisses de côté), les passages nouveaux seulement,
 * les colonnes d'une page, la mise en page de « Vérifier » (tout tient dans la fenêtre, « ⛶ En grand ») et le clavier.
 * L'état et la lecture : heritage-document-lu.js ; la page et la carte : -b.js ; les gestes : -c.js.
 * Ce que tu choisis pour un document est gardé avec lui (choix_json), et se change à tout moment : rien n'est effacé, rien n'est ajouté. */
(function () {
    'use strict';
    const X = window.LCNDA_EXT.documentLu, {UI, M, T, esc, RO, nb, pl, court, D, sx, B, wh, $, toast, api, F2} = X;
    const fold = s => M().fold(s || ''), neuve = x => !sx(x).s, ETATS = /^(pris|doute|non|panier|maj)$/;

    /* ═════════ ce que tu as dit de CE document ═════════ */
    const choix = X.choix = k => (D.doc?.choix || {})[k];
    X.choisir = (k, v) => { const c = {...(D.doc.choix || {})}; if (v == null || typeof v === 'object' && !Object.keys(v).length) delete c[k]; else c[k] = v; D.doc.choix = c; X.save({choix: c}); };
    const chap = v => { if (!v) return choix('chap') || {}; const c = {...(choix('chap') || {}), ...v}; for (const k of Object.keys(c)) if (!c[k] || Array.isArray(c[k]) && !c[k].length) delete c[k]; X.choisir('chap', c); trier(); };

    /* ═════════ les chapitres ═════════ */
    const NUM = /^(?:chapitre\b|\d{1,3}\s?[.):–—-]?\s)/i, LET = /^[A-Z]\s?[.):–—-]\s/, ANN = /^(?:annexes?|appendices?|pi[eè]ces? jointes?)\b/i;
    /** les annexes : à partir de la première (« Annexe A », ou « A. » après des chapitres numérotés) → les numéros de ces chapitres */
    X.annexes = N => { const i0 = N.findIndex((c, k) => k > 0 && ANN.test(c.nom) || LET.test(c.nom) && N.slice(0, k).filter(z => NUM.test(z.nom)).length > 1), S = new Set(); if (i0 > 0) N.forEach((c, k) => { if (k >= i0 && !NUM.test(c.nom)) S.add(k); }); return S; };
    /** à refaire quand la liste change (relier) : le chapitre de chaque proposition, les annexes, l'essentiel */
    X.chapitrer = () => {
        const C = D.raw?.chap || [], de = i => { let a = 0, z = C.length - 1, r = -1; while (a <= z) { const m = (a + z) >> 1; if (C[m].i <= i) { r = m; a = m + 1; } else z = m - 1; } return r; };
        const L = [{k: -1, nom: T('Le début'), u: 1, tags: []}, ...C.map((c, k) => ({k, nom: c.nom, u: B(c.i)?.u || 1, tags: c.tags || []}))], par = new Map(L.map(c => [c.k, c])), vus = new Map();
        for (const c of L) { const f = c.k < 0 ? '^' : fold(c.nom).slice(0, 90), n = (vus.get(f) || 0) + 1; vus.set(f, n); c.cle = n > 1 ? `${f}#${n}` : f; c.n = 0; c.par = {}; } // son nom sert de repère : il tient quand le document est relu
        for (const x of D.all) { x.c = C.length ? x.ch ?? (x.ou[0] ? de(x.ou[0].b) : null) : null; const c = x.fant ? null : par.get(x.c); if (c) { c.n++; c.par[x.s] = (c.par[x.s] || 0) + 1; } }
        const N = L.slice(1); for (const k of X.annexes(N)) N[k].ann = 1;
        // l'essentiel d'un long document : le chapitre des faits, celui des dates, celui des actes (seulement si c'est bien ce qu'il contient surtout)
        const P = N.filter(c => !c.ann && c.n); if (P.length > 5 && P.reduce((a, c) => a + c.n, 0) > 79) for (const [s, min] of [['fait', 5], ['date', 8], ['acte', 5]]) { const c = P.filter(c => (c.par[s] || 0) >= min && Object.values(c.par).every(n => n <= c.par[s])).sort((a, b) => b.par[s] - a.par[s])[0]; if (c) (c.ess ||= []).push(s); }
        D.CH = L.filter(c => c.n); D.CHpar = par; D.vers = [...new Set((D.raw || []).filter(x => x.et).map(x => String(x.et.v)))].sort((a, b) => parseFloat(a) - parseFloat(b)); trier();
    };
    /** ce que tu as mis de côté : des chapitres, ou tout ce qui n'est pas nouveau (jamais ce que tu as pris toi-même) */
    function trier() { const c = chap(), S = new Set(c.sans || []), v = parseFloat(c.depuis) || 0; for (const z of D.CHpar.values()) z.cote = S.has(z.cle); for (const x of D.all) x.hors = !x.fant && x.s !== 'libre' && (D.CHpar.get(x.c)?.cote || v && !(x.et && parseFloat(x.et.v) >= v)) ? 1 : 0; }
    X.dedans = x => !x.hors;
    const CH = X.CH = () => D.CH || [], plusieurs = () => CH().length > 1;
    const vueCh = () => { const v = chap().vue, C = CH(); return v === 'ann' && C.some(c => c.ann) ? 'ann' : v !== 'tout' && C.some(c => c.ess) ? 'ess' : 'tout'; };
    /** leur ordre : celui du document, l'essentiel d'abord, ou les annexes d'abord */
    const ordre = () => { const v = vueCh(), r = c => (v === 'ess' ? (c.ess ? 0 : c.ann ? 2 : 1) : v === 'ann' ? (c.ann ? 0 : 1) : 0); return [...CH()].sort((a, b) => r(a) - r(b) || a.k - b.k); };
    X.chDe = x => (plusieurs() ? x.c ?? null : null);
    const aVoir = c => { const f = X.dansListe(D.q); return D.all.some(x => x.c === c.k && neuve(x) && f(x)); };
    const premiere = () => { const n = D.list.find(neuve) || D.list[0]; D.sel = n?.key || null; D.place = 0; D.pass = null; if (n) D.page = n.u; };
    /** la première fois à « Vérifier » : le premier chapitre où il reste quelque chose à voir */
    X.debut = () => { D.ch = null; if (plusieurs() && !RO() && !ETATS.test(D.q)) D.ch = ordre().find(c => !c.cote && aVoir(c))?.k ?? null; X.liste(D.q); premiere(); };
    /** où tu en étais : le nom du chapitre, pas son numéro (il peut changer d'une version à l'autre) */
    X.chNom = () => (D.ch === undefined ? '' : D.ch === null ? '*' : D.CHpar?.get(D.ch)?.cle || '');
    X.chPos = nom => (RO() || !plusieurs() || nom === '*' ? null : nom ? CH().find(c => c.cle === nom)?.k : undefined); // undefined : pas encore choisi
    function allerCh(k) {
        const c = k == null ? null : D.CHpar.get(k); D.ch = c ? k : null; D.lis = false; X.liste(D.q); if (!D.list.length && !ETATS.test(D.q) && D.q !== 'reste') X.liste('reste');
        premiere(); if (c && !D.sel) D.page = c.u; if (D.step !== 2) X.aller(2); else X.d2();
    }
    X.allerCh = allerCh;
    /** la liste à gauche (ou le menu, quand la place manque) : le nombre est ce qui reste dans la liste que tu regardes */
    X.colonneCh = () => {
        const el = $('cha'), sel = $('chs'), ro = RO(), f = X.dansListe(D.q), N = new Map(), multi = plusieurs(), ver = $('ver'), c = chap(), dep = $('dep'); let tot = 0; for (const x of D.all) if (f(x)) { tot++; N.set(x.c, (N.get(x.c) || 0) + 1); }
        ver.classList.toggle('un-ch', !multi); ver.classList.toggle('sans-ch', !multi || !X.O.chapitres); $('bch').setAttribute('aria-pressed', X.O.chapitres ? 'true' : 'false');
        dep.hidden = !c.depuis || ro; if (c.depuis) dep.innerHTML = `${esc(T('Seulement ce qui est nouveau ou complété depuis la version {v}.', {v: c.depuis}))} <button type="button" class="dlu-p" data-f="deptout">${esc(T('Tout montrer'))}</button>`;
        if (!multi) { el.innerHTML = sel.innerHTML = ''; return; } const L = ordre().filter(z => z.k === D.ch || !z.cote && (N.get(z.k) || !ro)), cote = CH().filter(z => z.cote).length, reste = D.q === 'reste' && !ro, nom = z => (z ? z.nom : T('Tout le document')), n = z => (z ? N.get(z.k) || 0 : tot), dit = z => (n(z) ? nb(n(z)) : reste ? '✓' : '');
        const rg = z => (!z ? -1 : z.ess ? 0 : z.ann ? 2 : 1); let av = -1; const li = z => { const saut = rg(z) !== av && z && L[0] !== z ? ' class="s"' : ''; av = rg(z); return `<button type="button"${saut} data-ch="${z ? z.k : '*'}"${D.ch === (z ? z.k : null) ? ' aria-current="true"' : ''} title="${esc(nom(z))}"><span>${esc(nom(z))}</span><b>${dit(z)}</b></button>`; }, opt = z => `<option value="${z ? z.k : '*'}"${D.ch === (z ? z.k : null) ? ' selected' : ''}>${esc(court(nom(z), 70))}${dit(z) ? ` (${dit(z)})` : ''}</option>`;
        X.sansPerdre(el, () => { el.innerHTML = `${X.toutBtn?.() || ''}<h4>${esc(T('Chapitres'))}</h4>${[null, ...L].map(li).join('')}${cote && !ro ? `<p><button type="button" class="dlu-p" data-f="lecture">${esc(pl(cote, 'laissé de côté', 'laissés de côté'))}</button></p>` : ''}`; }); sel.innerHTML = [null, ...L].map(opt).join('');
        const ici = el.querySelector('[aria-current]'); if (ici && el.dataset.ici !== String(D.ch) && el.clientHeight && (ici.offsetTop < el.scrollTop + 34 || ici.offsetTop + ici.offsetHeight > el.scrollTop + el.clientHeight)) el.scrollTop = ici.offsetTop - 60; el.dataset.ici = String(D.ch);
    };
    /** ce qu'un titre annonce : « nouveau, version 7 » */
    X.etiq = x => (x.et ? `<span class="dlu-tag v">${esc(T(x.et.m === 'nouveau' ? 'nouveau, version {v}' : 'complété, version {v}', {v: x.et.v}))}</span>` : '');
    const suivant = () => { const C = ordre().filter(c => !c.cote || c.k === D.ch), i = C.findIndex(c => c.k === D.ch); return i < 0 ? null : [...C.slice(i + 1), ...C.slice(0, i)].find(aVoir) || null; };
    /** plus rien à vérifier ici : la suite, en un clic → [ce qui est dit, les boutons] */
    X.finHtml = () => {
        const dit = (t, k = 'info') => UI().notice(k, t), L = D.list, bt = (cl, at, t) => `<button type="button" class="button${cl}" ${at}>${esc(t)}</button>`, vide = T(L.length ? 'Choisis une ligne dans la liste.' : 'Rien ici.'), suite = RO() ? null : X.versSuite?.();
        if (RO()) return [dit(vide), bt('', 'data-pas="3"', T('Revenir au suivi'))]; if (ETATS.test(D.q)) return [dit(D.q === 'maj' && !L.length ? T('Tout est vu.') : vide, D.q === 'maj' && !L.length ? 'ok' : 'info'), suite ? bt('', `data-vq="${suite.k}"`, T('Ensuite : {t}', {t: `${suite.t} (${nb(suite.n)})`}) + ' →') : bt('', 'data-f="restes"', T('Revenir à ce qui reste à voir'))]; if (L.some(neuve)) return [dit(vide), bt('', 'data-f="restes"', T('Commencer'))];
        const c = D.ch == null ? null : D.CHpar.get(D.ch), s = suivant(), pas = L.filter(x => sx(x).s === 'passe').length, t = c ? T('« {t} » : tout est vu.', {t: court(c.nom, 70)}) : D.q === 'reste' ? T('Tout est vu.') : T('Cette liste est vue.');
        return [dit(t + (pas ? ' ' + T('Passées, encore à voir : {n}.', {n: nb(pas)}) : ''), 'ok'), (s ? bt('', `data-ch="${s.k}"`, T('Chapitre suivant : {t}', {t: court(s.nom, 60)}) + ' →') : suite ? bt('', `data-vq="${suite.k}"`, T('Ensuite : {t}', {t: `${suite.t} (${nb(suite.n)})`}) + ' →') : D.q !== 'reste' ? bt('', 'data-f="restes"', T('Revenir à ce qui reste à voir')) : bt('', 'data-pas="3"', T('Voir le suivi →'))) + (pas ? bt(' secondary', 'data-f="repasser"', T('Revoir celles que tu as passées')) : '')];
    };

    /* ═════════ 1 · par où commencer ═════════ */
    X.chapHtml = () => {
        const nv = RO() ? '' : X.versLigne?.() || ''; if (!plusieurs()) return nv; const C = CH().filter(c => !c.cote), R = new Map(), v = vueCh(), n = c => R.get(c.k) || 0, som = l => l.reduce((a, c) => a + n(c), 0), O = CH(); for (const x of D.all) if (!x.fant && !x.hors && X.reste(x)) R.set(x.c, (R.get(x.c) || 0) + 1);
        const ess = C.filter(c => c.ess), ann = C.filter(c => c.ann), autres = C.filter(c => !c.ess && !c.ann).sort((a, b) => n(b) - n(a) || a.k - b.k), trois = new Set(ess.flatMap(c => c.ess)).size === 3;
        const G = v === 'ess' ? [[T('L’essentiel : {n} à vérifier', {n: nb(som(ess))}), trois ? T('les faits, la chronologie et les actes') : '', ess], [T('Ensuite'), T('les chapitres les plus riches'), autres.slice(0, 5)]] : v === 'ann' ? [[T('Les annexes : {n} à vérifier', {n: nb(som(ann))}), ann.some(c => c.par.releve) ? T('surtout des listes, à ouvrir d’un bloc dans « Tout un registre »') : '', ann]] : [[T('Tout le document : {n} à vérifier', {n: nb(som(C))}), T('dans son ordre'), C]];
        const max = Math.max(1, ...G.flatMap(g => g[2]).map(c => c.n)), li = c => `<button type="button" data-ch="${c.k}"><span class="t">${esc(c.nom)}</span><small>${esc(wh(c.u))}</small><i class="b" aria-hidden="true"><i class="v" style="width:${(c.n - n(c)) / max * 100}%"></i><i style="width:${n(c) / max * 100}%"></i></i><b>${n(c) ? nb(n(c)) : '✓'}</b></button>`, vb = (k, t) => `<button type="button" class="button${v === k ? '' : ' secondary'} small" data-vue="${k}" aria-pressed="${v === k}">${esc(t)}</button>`;
        return `${nv}<div class="dlu-cap"><div class="dlu-row">${O.some(c => c.ess) ? vb('ess', T('L’essentiel d’abord')) : ''}${O.some(c => c.ess || c.ann) ? vb('tout', T('Tout le document')) : `<h4>${esc(T('Chapitres'))}</h4>`}${O.some(c => c.ann) ? vb('ann', T('Les annexes')) : ''}</div>
<div class="dlu-cl">${G.filter(g => g[2].length).map(([t, s, l]) => `<h5>${esc(t)}${s ? ` <small>${esc(s)}</small>` : ''}</h5>${l.map(li).join('')}`).join('')}${v === 'ess' && autres.length > 5 ? `<p><button type="button" class="dlu-p" data-vue="tout">${esc(T('et {n} autres', {n: nb(autres.length - 5)}))}</button></p>` : ''}</div>
<p class="muted">${esc(T('Le nombre à droite est ce qui reste à voir dans chaque chapitre.'))}</p><div class="dlu-row">${X.quiSuite() === 5 ? `<button type="button" class="button" data-pas="5">${esc(T('Suite : qui est qui'))} →</button>` : `<button type="button" class="button" data-pas="2">${esc(T('Vérifier →'))}</button>`}<span class="muted">${esc(T('Tu peux aussi ouvrir un chapitre directement.'))}</span></div></div>`;
    };
    /** comment l'app lit ce document : les titres, les colonnes, l'ordre, ce que tu laisses de côté */
    X.lectHtml = () => {
        const O = X.O, c = chap(), pdf = !!D.pages && !D.demo, sel = (at, v, l) => `<select ${at}>${l.map(([k, t]) => `<option value="${k}"${String(v) === String(k) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`, ch = (t, s, a) => `<label class="d">${esc(t)}${s}<small>${esc(a)}</small></label>`, multi = plusieurs(); if (!pdf && !multi && !D.vers.length) return '';
        return `<details class="dlu-adv" data-z="lect"${X.lectOpen ? ' open' : ''}><summary>⚙️ ${esc(T('Comment l’app lit ce document'))}</summary><div class="dlu-f">${pdf ? ch(T('Lire les titres'), sel('data-o="titres"', O.titres, [['sommaire', T('Dans le sommaire du PDF')], ['lettres', T('À la taille des lettres')]]), T('Le sommaire est plus sûr. S’il manque, l’app regarde la taille des lettres.')) + ch(T('Pages en deux colonnes'), sel('data-o="colonnes"', O.colonnes, [['auto', T('Automatique')], ['toujours', T('Toujours')], ['jamais', T('Jamais')]]), T('À côté de la page, « ▥ » le change pour cette page seulement.')) : ''}${D.vers.length ? ch(T('Montrer'), sel('data-dep', c.depuis || '', [['', T('Tout le document')], ...[...D.vers].reverse().map(v => [v, T('Seulement ce qui est nouveau ou complété depuis la version {v}', {v})])]), T('Va droit au nouveau ; le reste attend, rien n’est perdu.')) : ''}${multi ? ch(T('Ordre de la liste'), sel('data-o="ordre"', O.ordre, [['auto', T('Automatique')], ['doc', T('Comme dans le document')], ['sorte', T('Sorte par sorte')]]), T('Dans l’ordre du document, la page reste la même d’une ligne à l’autre.')) : ''}</div>
${multi ? `<p class="dlu-lb">${esc(T('Chapitres à laisser de côté'))}</p><div class="dlu-cks">${CH().map(z => `<label class="dlu-ck"><input type="checkbox" data-cote="${z.k}"${z.cote ? ' checked' : ''}> <span>${esc(court(z.nom, 90))}<small>${esc(wh(z.u))} · ${esc(pl(z.n, 'proposition'))}</small></span></label>`).join('')}</div>` : ''}</details>`;
    };

    /* ═════════ relire les pages autrement ═════════ */
    let relu = 0;
    /** les titres ou les colonnes changent : le fichier est déjà là, ses pages sont relues ; tes décisions suivent la même phrase */
    X.relirePages = async () => {
        const doc = D.doc, pages = D.pages; if (!pages || D.demo || !doc?.id) return; const moi = ++relu, la = () => moi === relu && D.doc === doc && !!X.root?.isConnected, ici = {step: D.step, page: D.page, q: D.q, ch: X.chNom(), sel: D.sel, lis: D.lis, zoom: D.zoom, neuf: D.leadNeuf};
        X.root.classList.add('is-busy'); toast(T('Je relis le document…'));
        try {
            await X.flush(); const g = await api('dlu_get', {id: doc.id}); if (!la()) return;
            const R = {model: await M().fromPdfDoux(pages, X.lecture(D.signets, g.doc), X.souffle), pdf: D.pdf, dims: D.dims, lecteur: D.lecteur, pages, signets: D.signets, joints: D.joints, xfa: D.xfa}; if (!la()) return; await X.preparer(R, g.doc); if (!la()) return;
            X.installer(R, g.doc, g.items); D.step = ici.step; D.lis = ici.lis; D.ch = ici.ch ? X.chPos(ici.ch) ?? null : undefined; X.liste(ici.q); D.sel = D.by.has(ici.sel) ? ici.sel : (D.list.find(x => x.u === ici.page) || D.list.find(neuve))?.key || null; D.page = Math.min(D.n, ici.page); X.draw(); X.accueilFiche?.(); D.leadNeuf = ici.neuf; if (D.step === 1) X.safiche(); return true;
        } catch (e) { toast(e.message, 'error'); } finally { if (moi === relu) X.root?.classList.remove('is-busy'); }
    };
    /** « ▥ 2 » : comment l'app lit cette page, et de quoi le changer */
    X.boutonCols = () => { const b = $('cols'); if (!b) return; b.hidden = !D.pages || !!D.demo || RO(); if (b.hidden) return; const n = D.model.cols?.get(D.page) || 1, t = T(n > 1 ? 'Cette page est lue en {n} colonnes. Clique pour changer.' : 'Cette page est lue d’un bloc. Clique pour changer.', {n}); b.textContent = `▥ ${n}`; b.title = t; b.setAttribute('aria-label', t); };
    const NC = ['Automatique', 'Une seule colonne', 'Deux colonnes', 'Trois colonnes', 'Quatre colonnes'];
    F2.cols = b => {
        const p = D.page, c = choix('cols') || {}, v = +c[p] || 0, met = n => { const o = {...c}; if (n) o[p] = n; else delete o[p]; X.choisir('cols', o); X.relirePages().then(ok => { if (ok) X.dire0(T('Page relue : {n}', {n: T(NC[n])}), () => { X.choisir('cols', c); X.relirePages(); }); }); };
        UI().menuAt(b, NC.map((t, n) => ({icon: v === n ? '✓' : '▥', label: T(t), run: () => met(n)})), {title: T('Lire cette page')});
    };

    /* ═════════ la mise en page : tout tient dans la fenêtre ═════════ */
    let obs = null;
    X.tailler = () => {
        const ver = $('ver'), ws = X.root.closest('.workspace'); obs?.disconnect(); obs = null; if (!ver) return;
        const pose = () => { if (!ver.isConnected) return void obs?.disconnect(); const h = (ws || document.documentElement).clientHeight - 20; ver.style.setProperty('--dlu-h', `${h}px`); ver.classList.toggle('flux', h < 440); }; pose(); if (window.ResizeObserver && ws) { obs = new ResizeObserver(pose); obs.observe(ws); }
    };
    X.cadrer = () => requestAnimationFrame(() => { const v = $('ver'); if (v?.isConnected && D.step === 2) v.scrollIntoView({block: 'start'}); });
    const seul = () => document.documentElement.classList.contains('is-ecran-seul');
    F2.grand = () => UI().ecranSeul?.();
    addEventListener('resize', () => { const g = X.root?.isConnected && $('grand'); if (g && (g.getAttribute('aria-pressed') === 'true') !== seul()) { g.setAttribute('aria-pressed', String(seul())); X.cadrer(); } }); // ⛶, Échap : la page se remet en place

    /* ═════════ les gestes ═════════ */
    Object.assign(F2, {
        chap() { X.setO({chapitres: !X.O.chapitres}); X.colonneCh(); X.page(); }, lis() { D.lis = !D.lis; X.lignes(); if (!D.lis) X.carte(); }, apres() { X.voisine(1); }, unmot(b) { const i = $('cher'); i.value = b.dataset.m; X.fouiller(i.value); i.focus(); },
        restes() { const c = D.ch; X.liste('reste'); if (!D.list.some(neuve) && c != null) { D.ch = null; X.liste('reste'); } premiere(); X.d2(); },
        repasser() { for (const x of D.list) if (sx(x).s === 'passe') { D.st[x.key] = {...sx(x), s: ''}; X.mark(x, {state: ''}); } premiere(); X.d2(); },
        deptout() { chap({depuis: ''}); X.liste(D.q); if (!X.cur()) premiere(); X.d2(); }, lecture() { X.lectOpen = true; X.aller(1); $('lect')?.scrollIntoView({block: 'center'}); },
    });
    const bind0 = X.bind;
    X.bind = root => {
        bind0(root);
        root.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !root.contains(b)) return; const d = b.dataset; if (d.ch !== undefined) allerCh(d.ch === '*' ? null : +d.ch); else if (d.vue) { chap({vue: d.vue}); X.d1(); } });
        root.addEventListener('change', e => {
            const t = e.target, d = t.dataset; if (d.z === 'chs') return allerCh(t.value === '*' ? null : +t.value);
            if (d.dep !== undefined) chap({depuis: t.value}); else if (d.cote !== undefined) { const c = D.CHpar.get(+d.cote), S = new Set(chap().sans || []); if (t.checked) S.add(c.cle); else S.delete(c.cle); chap({sans: [...S]}); } else return;
            if (D.ch != null && D.CHpar.get(D.ch)?.cote) D.ch = undefined; X.liste(D.q); if (!X.cur()) premiere(); X.apres(() => X.d1());
        });
        root.addEventListener('toggle', e => { if (e.target.dataset?.z === 'lect') X.lectOpen = e.target.open; }, true);
    };
    /** Entrée ajoute, → passe, ← revient, Z annule ; jamais pendant que tu écris, ni dans une fenêtre ou un menu ouvert */
    document.addEventListener('keydown', e => {
        if (D.step !== 2 || D.home || !D.model || !X.root?.isConnected || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.isComposing) return; const el = e.target?.closest ? e.target : document.body, ro = RO();
        if (document.querySelector('dialog[open], .ui-actmenu') || el.closest('input,select,textarea,summary,[contenteditable="true"]') || el !== document.body && !X.root.contains(el) && !el.closest('.toast')) return;
        const vue = $('vue'), large = el === vue && vue.scrollWidth > vue.clientWidth + 2, go = f => { e.preventDefault(); f(); };
        if (e.key === 'ArrowRight' && !large) go(() => (ro || D.pass || !X.cur() || sx(X.cur()).s === 'pris' || D.lis ? X.voisine(1) : F2.passe())); else if (e.key === 'ArrowLeft' && !large) go(() => X.voisine(-1));
        else if (ro) return; else if (e.key === 'Enter' && !el.closest('button,a')) { const b = !D.lis && $('carte').querySelector('.dlu-go > .button'); if (b && !X.root.classList.contains('is-busy')) go(() => b.click()); }
        else if (/^z$/i.test(e.key)) { const b = [...document.querySelectorAll('.toast.undo:not(.is-leaving) .ui-toast-btn')].at(-1); if (b) go(() => b.click()); }
    });
})();
