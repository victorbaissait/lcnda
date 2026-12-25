/* LCNDA — 📊 Les dessins des « Archives qui parlent » en vrais diagrammes (groupe « archivesDessin », demandé par heritage-diagram-tard.js).
 * Le même dessin que dans la lecture (app-archives-parlent-dessin.js), mais dont chaque case est une ligne d'un tableau, avec ses couleurs, et
 * dont chaque morceau se déplace, se réécrit, se cache ou se remplace (« 🎨 Refaire le dessin »).
 *   LCNDA_ARCHIVES_PARLENT.specDe(modèle) → {kind, o, rows}   ·   LCNDA_ARCHIVES_PARLENT.modeleDe({kind, o, rows}) → modèle
 * Un dessin « libre » (une carte, un cercle, des photos) devient ses formes simples : rectangles, traits, textes, tracés, ronds, images.
 * Les noms, les tableaux et les exemples : app-archives-parlent.js. Essai : tests/test-archives-parlent.js. */
(function (root) {
    'use strict';
    const ext = root.LCNDA_EXT, K = root.LCNDA_ARCHIVES_PARLENT, TD = ext?.diagramTard; if (!K?.dessinSvg || K.specDe) return;
    const {T, esc, arr, obj} = K, N = v => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; }, q = n => Math.round(n * 10) / 10, S = v => String(v ?? '');
    const HEX = /^#[0-9a-f]{6}$/i, ETATS = ['', 'sur', 'prob', 'voir', 'mort', 'exclu', 'moi'], KIND = {frise: 'arfrise', arbre: 'ararbre', echelle: 'arechelle', cotes: 'arcotes', plan: 'arplan', barres: 'arbarres', chemin: 'archemin', courbe: 'arcourbe', libre: 'arlibre'};
    const nu = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v != null)), etat = s => (ETATS.includes(S(s)) ? S(s) : '');
    const cas = (x, plus = {}) => { const o = obj(x); return nu({...plus, t: S(o.t), p: S(o.p), s: etat(o.s)}); };

    /* ═════════ un modèle → un diagramme ═════════ */
    function specDe(m0) {
        const m = obj(m0), kind = KIND[m.forme]; if (!kind) return null; const o = {title: S(m.titre)}; let rows = [];
        if (m.forme === 'frise') {
            const de = Math.round(N(m.de)), a = Math.round(N(m.a)), e = typeof m.etat === 'function' ? m.etat : y => obj(m.etat)[y]; Object.assign(o, {de, a});
            for (let y = de; y <= a;) { const s = etat(e(y)); let k = y; while (k < a && etat(e(k + 1)) === s) k++; if (s) rows.push(nu({y, j: k > y ? k : '', s})); y = k + 1; }
            arr(m.reperes).forEach(r => rows.push(nu({y: Math.round(N(r.y)), t: S(r.t)}))); for (const [k, v] of Object.entries(obj(m.legende))) if (ETATS.includes(k)) o[`l_${k || 'rien'}`] = S(v);
        } else if (m.forme === 'arbre') { Object.assign(o, nu({haut: S(m.haut?.t), hautp: S(m.haut?.p), hauts: etat(m.haut?.s)})); rows = arr(m.branches).flatMap(b => [cas(b), ...arr(b.enfants).map(e => cas(e, {sous: S(b.t)}))]); }
        else if (m.forme === 'echelle') rows = [cas(m.commun, {ou: 'c'}), ...arr(m.gauche).map(x => cas(x, {ou: 'g'})), ...arr(m.droite).map(x => cas(x, {ou: 'd'}))];
        else if (m.forme === 'cotes') { Object.assign(o, nu({tg: S(m.gauche?.t), td: S(m.droite?.t)})); rows = [...(m.centre ? [cas(m.centre, {ou: 'c'})] : []), ...arr(m.gauche?.l).map(x => cas(x, {ou: 'g'})), ...arr(m.droite?.l).map(x => cas(x, {ou: 'd'}))]; }
        else if (m.forme === 'plan') rows = [['centre', 'c'], ['nord', 'n'], ['ouest', 'o'], ['est', 'e'], ['sud', 's']].filter(x => m[x[0]]).map(([k, ou]) => cas(m[k], {ou}));
        else if (m.forme === 'barres') rows = arr(m.l).map(x => nu({t: S(x.t), v: x.v ?? '', vt: S(x.vt), s: etat(x.s)}));
        else if (m.forme === 'chemin') { if (m.sansFleche) o.nofl = 1; rows = arr(m.l).filter(Boolean).map(x => cas(x, {y: x.y ?? ''})); }
        else if (m.forme === 'courbe') rows = arr(m.l).map(x => nu({y: x.y, v: x.v ?? '', vt: S(x.vt), s: etat(x.s)}));
        else return libre(m, o);
        return {kind, o, rows};
    }
    /** un dessin libre, remis en formes simples ; chacune garde le nom de son morceau */
    function libre(m, o) {
        const w = N(m.w) || 520, d = K.dessinSvg(m, {w, fs: 14, papier: true, sansTitre: true}); if (!d?.svg || typeof document === 'undefined') return null;
        const h = document.createElement('div'); h.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden'; const doc = new DOMParser().parseFromString(d.svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '), 'image/svg+xml'), el = doc.documentElement; if (el.nodeName !== 'svg') return null;
        const svg = document.importNode(el, true); h.appendChild(svg); document.body.appendChild(h); const rows = [];
        svg.querySelectorAll('rect,line,text,path,circle,ellipse,polygon,polyline,image').forEach(e => {
            const g = e.closest('[data-pc]'), M = e.getCTM() || {a: 1, b: 0, c: 0, d: 1, e: 0, f: 0}, k = Math.hypot(M.a, M.b) || 1, A = (n, x = 0) => (e.hasAttribute(n) ? N(e.getAttribute(n)) : x), pt = (x, y) => [q(M.a * x + M.c * y + M.e), q(M.b * x + M.d * y + M.f)], coul = n => { const v = S(e.getAttribute(n)); return HEX.test(v) ? v.toLowerCase() : ''; };
            const base = {m: S(g?.getAttribute('data-pc')), n: S(g?.getAttribute('data-pn'))}, trait = {c: coul('stroke'), z: e.hasAttribute('stroke') ? q(A('stroke-width', 1) * k) : '', d: S(e.getAttribute('stroke-dasharray')).replace(/[^0-9. ]/g, ''), f: coul('fill')}, n = e.nodeName;
            if (n === 'rect') { const [x, y] = pt(A('x'), A('y')); rows.push(nu({q: 'rect', x, y, w: q(A('width') * k), h: q(A('height') * k), ...trait, ...base})); }
            else if (n === 'line') { const [x, y] = pt(A('x1'), A('y1')), [x2, y2] = pt(A('x2'), A('y2')); rows.push(nu({q: 'trait', x, y, w: q(x2 - x), h: q(y2 - y), ...trait, ...base})); }
            else if (n === 'text') { const [x, y] = pt(A('x'), A('y')), r = q(Math.atan2(M.b, M.a) * 180 / Math.PI); rows.push(nu({q: 'texte', t: e.textContent, x, y, z: q(A('font-size', 14) * k), f: coul('fill'), g: Number(e.getAttribute('font-weight')) >= 600 ? 1 : '', a: S(e.getAttribute('text-anchor')), r: r || '', ...base})); }
            else if (n === 'circle' || n === 'ellipse') { const [x, y] = pt(A('cx'), A('cy')); rows.push(nu({q: 'rond', x, y, w: q(A(n === 'circle' ? 'r' : 'rx') * 2 * k), h: q(A(n === 'circle' ? 'r' : 'ry') * 2 * k), ...trait, ...base})); }
            else if (n === 'image') { const [x, y] = pt(A('x'), A('y')), u = S(e.getAttribute('href') || e.getAttribute('xlink:href')); if (/^media\//.test(u)) rows.push(nu({q: 'image', t: decodeURIComponent(u.slice(6)), x, y, w: q(A('width') * k), h: q(A('height') * k), ...base})); }
            else { const p = n === 'path' ? S(e.getAttribute('d')) : S(e.getAttribute('points')).trim().replace(/[\s,]+/g, ' ').replace(/^(\S+ \S+) /, 'M$1L') + (n === 'polygon' ? 'Z' : ''); if (p) rows.push(nu({q: 'trace', p: p.slice(0, 60000), x: q(M.e) || '', y: q(M.f) || '', w: k === 1 ? '' : Math.round(k * 1000) / 1000, ...trait, ...base})); }
        });
        h.remove(); return {kind: 'arlibre', o: {...o, lw: w, lh: Math.ceil(d.h)}, rows: rows.slice(0, 3000)};
    }

    /* ═════════ un diagramme → son modèle ═════════ */
    const TITRE_LEG = {rien: ''};
    function modeleDe(spec) {
        const o = obj(spec?.o), R = arr(spec?.rows).filter(x => x && typeof x === 'object'), titre = S(o.title), de = ou => R.filter(r => S(r.ou || 'g') === ou), c = x => (x ? {t: S(x.t), p: S(x.p), s: etat(x.s)} : null);
        switch (spec?.kind) {
            case 'arfrise': {
                const ys = R.map(r => Math.round(N(r.y))).filter(Boolean), d = Math.round(N(o.de)) || (ys.length ? Math.min(...ys) : 0), a = Math.round(N(o.a)) || (ys.length ? Math.max(...ys) : 0), e = {}, legende = {}; if (!d || !a) return null;
                R.forEach(r => { const y = Math.round(N(r.y)); if (y && r.s) for (let k = y; k <= Math.min(a, Math.max(y, Math.round(N(r.j)) || y)); k++) e[k] = etat(r.s); }); Object.entries(o).forEach(([k, v]) => { const x = /^l_(\w+)$/.exec(k); if (x && v) legende[x[1] in TITRE_LEG ? '' : x[1]] = S(v); });
                return {forme: 'frise', titre, de: d, a, etat: e, legende, reperes: R.filter(r => N(r.y) && (r.t || !r.s)).map(r => ({y: Math.round(N(r.y)), t: S(r.t)}))};
            }
            case 'ararbre': { const B = []; R.forEach(r => { const p = r.sous ? [...B].reverse().find(b => b.t === S(r.sous)) : null; if (p) p.enfants.push(c(r)); else B.push({...c(r), enfants: []}); }); return {forme: 'arbre', titre, haut: {t: S(o.haut), p: S(o.hautp), s: etat(o.hauts)}, branches: B}; }
            case 'arechelle': return {forme: 'echelle', titre, commun: c(de('c')[0]) || {t: '?', s: 'voir'}, gauche: de('g').map(c), droite: de('d').map(c)};
            case 'arcotes': return {forme: 'cotes', titre, centre: c(de('c')[0]), gauche: {t: S(o.tg), l: de('g').map(c)}, droite: {t: S(o.td), l: de('d').map(c)}};
            case 'arplan': return {forme: 'plan', titre, ...Object.fromEntries([['centre', 'c'], ['nord', 'n'], ['ouest', 'o'], ['est', 'e'], ['sud', 's']].map(([k, x]) => [k, c(de(x)[0]) || {t: '?', s: 'voir'}]))};
            case 'arbarres': return {forme: 'barres', titre, l: R.map(r => ({t: S(r.t), v: N(r.v), ...(S(r.vt) ? {vt: S(r.vt)} : {}), s: etat(r.s)}))};
            case 'archemin': return {forme: 'chemin', titre, sansFleche: !!o.nofl, l: R.map(r => ({...c(r), y: S(r.y)}))};
            case 'arcourbe': return {forme: 'courbe', titre, l: R.filter(r => S(r.y) !== '').map(r => ({y: N(r.y), v: S(r.v) === '' ? '' : N(r.v), ...(S(r.vt) ? {vt: S(r.vt)} : {}), s: etat(r.s)}))};
        }
        return null;
    }

    /* ═════════ le dessin ═════════ */
    const pale = h => { const n = parseInt(h.slice(1), 16); return (.299 * (n >> 16) + .587 * ((n >> 8) & 255) + .114 * (n & 255)) > 150; };
    /** les couleurs choisies ; sans rien : noir, blanc et bleu */
    function couleurs(o) { const x = k => (HEX.test(S(o[k])) ? o[k] : ''), e = x('encre'), f = x('fond'), b = x('bleu'), c = x('clair'); return nu({encre: e, noir: e, fond: f, surEncre: e ? (pale(e) ? '#111111' : '#ffffff') : '', bleu: b, surBleu: b ? (pale(b) ? '#111111' : '#ffffff') : '', clair: c}); }
    const attend = (W, fs, t) => ({h: fs * 4, svg: `<text x="${q(W / 2)}" y="${q(fs * 2)}" text-anchor="middle" font-size="${fs}" fill="#5b6470">${esc(t)}</text>`, legend: [], desc: t});
    const rendre = (spec, W, fs) => { const o = obj(spec.o), m = modeleDe(spec), z = Math.max(12, Math.round((N(fs) || 14) * 1.3)), r = m ? K.dessinSvg(m, {w: W, fs: z, papier: true, sansTitre: true, couleurs: couleurs(o)}) : null; return r ? {h: r.h, svg: r.inner, legend: [], desc: S(o.title) || T('Petit dessin')} : attend(W, z, T('Ajoute une ligne au tableau : le dessin se fait tout seul.')); };
    const TRACE = /^[MLHVCSQTAZ\d\s,.eE+-]+$/i;
    /** les formes simples : ses nombres, ses couleurs et ses tracés sont relus, le reste ne passe pas */
    function rendreLibre(spec, W, fs) {
        const o = obj(spec.o), C = {...K.PAPIER, ...couleurs(o)}, vers = Object.fromEntries(['encre', 'fond', 'bleu', 'clair', 'gris'].map(k => [K.PAPIER[k].toLowerCase(), C[k]])), coul = (v, sans) => { const s = S(v).toLowerCase(); return HEX.test(s) ? vers[s] || s : sans; };
        const w = Math.max(50, N(o.lw) || 520), k = W / w, R = arr(spec.rows).filter(x => x && typeof x === 'object'); if (!R.length) return attend(W, Math.max(10, N(fs) || 14), T('Ajoute une ligne au tableau : le dessin se fait tout seul.'));
        const un = r => {
            const x = N(r.x), y = N(r.y), rw = Math.max(0, N(r.w)), rh = Math.max(0, N(r.h)), trait = ` stroke="${coul(r.c, 'none')}"${S(r.z) !== '' ? ` stroke-width="${Math.max(0, N(r.z))}"` : ''}${/^[\d. ]+$/.test(S(r.d)) ? ` stroke-dasharray="${S(r.d)}"` : ''}`, f = ` fill="${coul(r.f, 'none')}"`;
            switch (r.q) {
                case 'trait': return `<line x1="${x}" y1="${y}" x2="${q(x + N(r.w))}" y2="${q(y + N(r.h))}" stroke="${coul(r.c, C.encre)}" stroke-width="${S(r.z) !== '' ? Math.max(.2, N(r.z)) : 2}"${/^[\d. ]+$/.test(S(r.d)) ? ` stroke-dasharray="${S(r.d)}"` : ''}/>`;
                case 'texte': return `<text x="${x}" y="${y}" font-size="${Math.max(3, N(r.z) || 14)}" fill="${coul(r.f, C.encre)}"${r.g ? ' font-weight="700"' : ''} text-anchor="${['start', 'end'].includes(r.a) ? r.a : 'middle'}"${N(r.r) ? ` transform="rotate(${N(r.r)} ${x} ${y})"` : ''}>${esc(S(r.t).slice(0, 400))}</text>`;
                case 'rond': return `<ellipse cx="${x}" cy="${y}" rx="${rw / 2}" ry="${(rh || rw) / 2}"${f}${trait}/>`;
                case 'trace': return TRACE.test(S(r.p)) ? `<path d="${S(r.p)}"${N(r.x) || N(r.y) || N(r.w) ? ` transform="translate(${x} ${y}) scale(${N(r.w) || 1})"` : ''}${f}${trait}/>` : '';
                case 'image': return S(r.t) && !/^[a-z]+:|^\/|\.\./i.test(S(r.t)) ? `<image href="media/${S(r.t).split('/').map(encodeURIComponent).join('/')}" x="${x}" y="${y}" width="${rw}" height="${rh}" preserveAspectRatio="xMidYMid slice"/>` : '';
                default: return `<rect x="${x}" y="${y}" width="${rw}" height="${rh}"${f}${trait}/>`;
            }
        };
        const G = []; R.forEach((r, i) => { const cle = S(r.m) || `forme:${i + 1}`, d = G[G.length - 1]; if (d && d.cle === cle) d.s += un(r); else G.push({cle, n: S(r.n) || S(r.t) || T('Une forme'), s: un(r)}); });
        const pc = TD?.pc || ((a, b, s) => (s ? `<g data-pc="${esc(a)}" data-pn="${esc(b)}">${s}</g>` : '')), vus = new Map(), cle = c => { const n = (vus.get(c) || 0) + 1; vus.set(c, n); return n > 1 ? `${c}-${n}` : c; };
        return {h: Math.ceil((N(o.lh) || 300) * k), svg: `<g transform="scale(${Math.round(k * 1000) / 1000})">${G.map(g => pc(cle(g.cle), g.n, g.s)).join('')}</g>`, legend: [], desc: S(o.title) || T('Petit dessin')};
    }
    /* ═════════ « 📊 Partir des données » : ni fiche confidentielle, ni vivant nommé (les outils communs de heritage-diagram-lot17.js) ═════════ */
    const vide = () => new Error(T('Rien à dessiner pour ce choix.')), court = s => S(s).split(',')[0].trim(), maj = w => { const s = T(w); return s.charAt(0).toUpperCase() + s.slice(1); };
    const FAITS = [[/^(birth|birt|naiss)/, 'naissance'], [/^(bapt|chr)/, 'baptême'], [/^(occu|profess|metier|métier)/, 'métier'], [/^resi/, 'résidence'], [/^(cens|recens)/, 'recensement'], [/^mili/, 'service militaire'], [/^(death|deat|deces|décès)/, 'décès'], [/^(buri|crem|inhum|sepult)/, 'sépulture']];
    const H = () => { const h = ext?.diagramLot17?.H; if (!h?.base) throw new Error(T('Les données de l’arbre ne sont pas chargées ici.')); return h; }, bon = Number.isFinite, vies = (D, p) => (p && !D.isLiving(p) && (bon(p.by) || bon(p.dy)) ? `${bon(p.by) ? p.by : '?'} – ${bon(p.dy) ? p.dy : '?'}` : '');
    const gens = (D, p, plus = {}) => nu({...plus, t: D.nameOf(p), p: vies(D, p)}), cote = s => { while (s > 3) s >>= 1; return s; }, avec = (spec, title, rows, o = {}) => { if (!rows.length) throw vide(); return {...spec, rows, o: {...obj(spec.o), title, ...o}}; };
    /** la vie datée d'une personne : [{y, w (le mot), p (où, avec qui)}], dans l'ordre */
    function etapes(D, p) {
        const l = [], lieu = id => court(D.placeName(id)), met = (y, w, ou) => { if (bon(y) && w && !l.some(x => x.y === y && x.w === w)) l.push({y, w, p: ou}); }, rang = w => (w === 'mariage' ? 3.5 : FAITS.findIndex(x => x[1] === w));
        H().eventsOf(D, p.id).forEach(([, y, k, id]) => { if (!/^(marr|mari|marc|marb|enga)/.test(k)) met(y, FAITS.find(([r]) => r.test(k))?.[1], lieu(id)); }); met(p.by, l.some(x => x.w === 'naissance') ? '' : 'naissance', lieu(p.bp)); met(p.dy, l.some(x => x.w === 'décès') ? '' : 'décès', lieu(p.dp));
        H().couplesOf(D, p.id).forEach(([a, b, y, id]) => { const c = D.byId.get(a === p.id ? b : a); met(y, 'mariage', [c && !D.isLiving(c) ? D.nameOf(c) : '', lieu(id)].filter(Boolean).join(' · ')); });
        return l.sort((a, b) => a.y - b.y || rang(a.w) - rang(b.w));
    }
    /** la personne de départ ; vivante, ou sans rien à montrer : l'ancêtre le plus proche qui a de quoi (d'un côté, si on le demande) */
    function choisir(D, key, assez) { const h = H(); for (const [s, p] of [...h.sosaOf(D, h.rootOf(D), 10)].sort((a, b) => a[0] - b[0])) if (!D.isLiving(p) && (key === 'moi' || cote(s) === (key === 'pere' ? 2 : 3)) && assez(p)) return p; throw vide(); }
    const enfants = (D, id) => arr(D.kids.get(id)).map(i => D.byId.get(i)).filter(Boolean).sort((a, b) => (a.by ?? 9999) - (b.by ?? 9999));
    const DE = {
        arfrise: async (spec, key) => {
            const D = await H().base(), p = choisir(D, key, x => etapes(D, x).length > 1), l = etapes(D, p), fin = l.find(x => x.w === 'décès' || x.w === 'sépulture')?.y, n = l[0].y, der = l[l.length - 1].y, a = fin === undefined ? Math.max(der + 5, n + 90) : fin + 4;
            return avec(spec, T('La vie de {name}', {name: D.nameOf(p)}), [...(fin === undefined ? [{y: n, j: der, s: 'sur'}, {y: der + 1, j: a, s: 'prob'}] : [...(fin > n ? [{y: n, j: fin - 1, s: 'sur'}] : []), {y: fin, j: a, s: 'mort'}]), ...l.slice(0, 12).map(x => ({y: x.y, t: maj(x.w)}))],
                {de: n, a, l_rien: '', l_sur: T('vivant'), l_prob: fin === undefined ? T('possible') : '', l_mort: fin === undefined ? '' : T('déjà mort'), l_voir: '', l_exclu: ''});
        },
        archemin: async (spec, key) => { const D = await H().base(), p = choisir(D, key, x => etapes(D, x).length > 1); return avec(spec, T('La vie de {name}', {name: D.nameOf(p)}), etapes(D, p).slice(0, 16).map(x => nu({y: x.y, t: maj(x.w), p: x.p}))); },
        ararbre: async (spec, key) => { const D = await H().base(), p = choisir(D, key, x => enfants(D, x.id).length), t = D.nameOf(p); return avec(spec, T('Descendance de {name}', {name: t}), enfants(D, p.id).slice(0, 12).flatMap(e => [gens(D, e), ...enfants(D, e.id).slice(0, 12).map(x => gens(D, x, {sous: D.nameOf(e)}))]), {haut: t, hautp: vies(D, p), hauts: ''}); },
        arechelle: async (spec, key) => {
            const D = await H().base(), ligne = (e, n) => [e, ...(n > 1 ? enfants(D, e.id).map(x => ligne(x, n - 1)).sort((a, b) => b.length - a.length)[0] || [] : [])], p = choisir(D, key, x => enfants(D, x.id).length > 1), L = enfants(D, p.id).map(e => ligne(e, 4)).sort((a, b) => b.length - a.length).slice(0, 2);
            const autre = D.byId.get(L[0][0].fa === p.id ? L[0][0].mo : L[0][0].fa); return avec(spec, T('Descendance de {name}', {name: D.nameOf(p)}), [{ou: 'c', t: [D.nameOf(p), D.nameOf(autre)].filter(Boolean).join(' × ')}, ...L.flatMap((l, i) => l.map((x, k) => gens(D, x, nu({ou: i ? 'd' : 'g', s: k === l.length - 1 ? 'moi' : ''}))))]);
        },
        arcotes: async (spec, key) => { const h = H(), D = await h.base(), n = Number(key.split(':')[1]) || 3, A = [...h.sosaOf(D, h.rootOf(D), n)].sort((a, b) => a[0] - b[0]); if (A.length < 2) throw vide(); return avec(spec, T('Mes ancêtres ({n} générations)', {n: String(n)}), A.map(([s, p]) => gens(D, p, nu({ou: s === 1 ? 'c' : cote(s) === 2 ? 'g' : 'd', s: s === 1 ? 'moi' : ''}))), {tg: T('Côté du père'), td: T('Côté de la mère')}); },
        /** le lieu de naissance au milieu ; dans chaque direction, le lieu de la famille le plus proche (jamais celui d'un vivant) */
        arplan: async (spec, key) => {
            const h = H(), D = await h.base(), permis = new Set(), ok = i => { const p = D.byId.get(i); return !!p && !D.isLiving(p); }; D.people.forEach(p => { if (!D.isLiving(p)) [p.bp, p.dp].forEach(x => x && permis.add(x)); }); D.events.forEach(([i, , , id]) => { if (id && ok(i)) permis.add(id); }); D.couples.forEach(([a, b, , id]) => { if (id && ok(a) && ok(b)) permis.add(id); });
            const autour = p => { const c = D.ll(p.bp), nom = court(D.placeName(p.bp)), pres = {}; if (!c || !nom) return null; permis.forEach(id => { const g = D.ll(id), n = court(D.placeName(id)), d = g ? h.km(c, g) : 0; if (!n || n === nom || d < .3) return; const y = g[0] - c[0], x = (g[1] - c[1]) * Math.cos(c[0] * Math.PI / 180), ou = Math.abs(y) >= Math.abs(x) ? (y > 0 ? 'n' : 's') : x > 0 ? 'e' : 'o'; if (!pres[ou] || d < pres[ou].d) pres[ou] = {n, d}; }); return Object.keys(pres).length ? {nom, pres} : null; };
            const p = choisir(D, key, x => autour(x)), {nom, pres} = autour(p); return avec(spec, nom, [{ou: 'c', t: nom, p: `${maj('naissance')} · ${D.nameOf(p)}`, s: 'moi'}, ...['n', 'o', 'e', 's'].filter(k => pres[k]).map(k => ({ou: k, t: pres[k].n, p: T('à {n} km', {n: Math.max(1, Math.round(pres[k].d))})}))]);
        },
        arbarres: async (spec, key) => { const [q, R] = await compte(key); return avec(spec, T(q[1]), R.filter(x => Number(x.value) > 0).map(x => ({t: S(x.label), v: Number(x.value)}))); },
        arcourbe: async (spec, key) => { // une décennie sans acte compte pour 0 : la courbe ne saute pas par-dessus
            const [q, R] = await compte(key), n = new Map(); R.forEach(x => { const y = Number(/\d{3,4}/.exec(S(x.label))?.[0]); if (y && bon(Number(x.value))) n.set(y, (n.get(y) || 0) + Number(x.value)); }); if (!n.size) throw vide();
            const Y = [...n.keys()], rows = []; for (let y = Math.min(...Y); y <= Math.max(...Y); y += 10) rows.push({y, v: n.get(y) || 0}); return avec(spec, T(q[1]), rows);
        },
        arlibre: async (spec, key) => { const k = /^anc/.test(key) ? 'arcotes' : 'ararbre', s = await DE[k]({}, key), r = libre(modeleDe({...s, kind: k}), {title: s.o.title}); if (!r) throw vide(); return avec(spec, r.o.title, r.rows, r.o); },
    };
    /** une des questions de « 🧮 Compter dans ma base » → [la question, les lignes] */
    async function compte(id) { const O = ext?.diagramAppOpts, q = O?.PRESETS?.find(x => x[0] === id); if (!q || !O.count) throw new Error(T('Les chiffres ne sont pas encore prêts.')); return [q, arr((await O.count({limit: 12, ...q[2]}))?.rows)]; }
    Object.assign(K, {specDe, modeleDe, dessinDe: spec => (spec?.kind === 'arlibre' ? rendreLibre : rendre)(spec, 520, 14)});
    TD?.fill?.('archivesDessin', {...Object.fromEntries(Object.values(KIND).filter(k => k !== 'arlibre').map(k => [k, {render: rendre, from: DE[k]}])), arlibre: {render: rendreLibre, from: DE.arlibre}});
    if (typeof module === 'object' && module.exports) module.exports = K;
})(typeof window !== 'undefined' ? window : globalThis);
