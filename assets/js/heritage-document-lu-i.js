// 📄 « Un document », une nouvelle version : « Version 2 → version 3 » (docs/UI.md).
// D'abord ce qui est nouveau (les passages que le document étiquette lui-même, le reste des chapitres, les annexes, les personnes), puis ce qui change, avec l'avant et l'après, et ce qui n'y est plus.
// La comparaison : app-document-lu-version.js. Ce que tu avais décidé suit (lib/document_lu.php, dlu_version) ; rien de ce que tu as déjà pris ne change sans toi.
// Gardé avec le document : choix.neuf = {de, a, n: [les marques des nouvelles], c: {marque: [[champ, avant]…]}, p: [[titre, page, sorte, prise ou non]…]}.
'use strict';
(() => {
    const X = window.LCNDA_EXT.documentLu, {UI, M, T, esc, RO, api, post, nb, num, pl, court, toast, D, sx, wh, $, F2, lead, titre, DEG} = X;
    const A = () => window.LCNDA_APP, MAX = 8, PLEIN = 300;

    /* ═════════ ce qui est gardé avec le document ═════════ */
    let memo = null; const garde = () => { const c = RO() ? null : D.doc?.choix?.neuf; if (!c || typeof c !== 'object') return null; if (memo?.c !== c) memo = {c, n: new Set(c.n || []), ch: new Map(Object.entries(c.c || {}))}; return memo; };
    const marque = x => { if (!x?.key) return ''; if (x.mq?.[0] !== x.key) x.mq = [x.key, M().empreinte(x.key)]; return x.mq[1]; }; // un nom réuni n'a pas toujours sa propre carte
    /** un passage que le document étiquette « nouveau » ou « complété » depuis l'ancienne version ; le reste des chapitres ; les annexes ; les personnes */
    const sorte = (x, ann, de) => (x.s === 'gens' ? 'n4' : ann ? 'n3' : x.et && !(parseFloat(x.et.v) <= parseFloat(de)) ? 'n1' : 'n2');
    /** quelqu'un est nouveau quand aucune de ses écritures n'était dans l'ancienne version */
    const gensNeuf = (p, est) => { const L = p && !p.mis ? (p.noms || []).filter(n => n.x?.key) : []; return !!L.length && L.every(n => est(n.x)); };
    const calcule = (x, g) => {
        if (x.fant || x.s === 'libre') return ''; const k = marque(x); if (g.ch.has(k)) return 'chg'; if (!g.n.has(k)) return '';
        if (x.s === 'gens') { const p = X.quiPers?.(x.titre); if (p && !gensNeuf(p, y => g.n.has(marque(y)))) return ''; } return sorte(x, D.CHpar?.get(x.c)?.ann, g.c.de);
    };
    /** la liste de chaque proposition, cherchée une fois : à refaire quand les propositions, les chapitres, « Qui est qui » ou la version suivie changent */
    let faits = null; const ranges = () => { const g = garde(); if (!g) return null; if (faits?.g !== g || faits.A !== D.all || faits.C !== D.CHpar || faits.Q !== D.QQ) { const m = new Map(); for (const x of D.all) { const t = calcule(x, g); if (t) m.set(x, t); } faits = {g, A: D.all, C: D.CHpar, Q: D.QQ, m, deux: ![...m.values()].some(t => t === 'n1' || t === 'n3')}; } return faits; };
    const tas = X.versTas = x => ranges()?.m.get(x) || '';
    /** « nouveau », « changé » : à côté du titre d'une proposition, quand le document ne l'étiquette pas lui-même */
    X.versTag = x => { const t = tas(x); return !t ? '' : t === 'chg' ? `<span class="dlu-tag v">${esc(T('changé'))}</span>` : x.et ? '' : `<span class="dlu-tag v">${esc(T('nouveau'))}</span>`; };
    X.versNom = p => { const g = garde(); return g && gensNeuf(p, y => g.n.has(marque(y))) ? `<span class="dlu-tag v">${esc(T('nouveau'))}</span>` : ''; };

    /* ═════════ les listes ═════════ */
    const TAS = {maj: ['✎', () => T('À revoir : le document a changé')], n1: ['🆕', () => T('dans des passages étiquetés')], n2: ['🆕', () => T(seul2 ? 'Ce qui est nouveau' : 'dans le reste des chapitres')], n3: ['🆕', () => T('dans les annexes')], n4: ['👥', () => T('Personnes nouvelles')], chg: ['🔁', () => T('Ce qui change')], parti: ['–', () => T('Ce qui n’y est plus')]};
    const SUITE = ['maj', 'n1', 'n2', 'n3', 'n4', 'chg']; let seul2 = false; // seul2 : ni étiquettes ni annexes, une seule liste de nouveautés
    X.versFilt = () => { const g = garde(), o = {}; if (!g) return o; seul2 = ranges().deux; for (const k of SUITE) o[k] = [`${TAS[k][0]} ${TAS[k][1]()}`, k === 'maj' ? x => sx(x).s === 'pris' && !!sx(x).maj : x => tas(x) === k && X.reste(x)]; return o; };
    X.versListes = () => (garde() ? SUITE : []);
    X.versTitre = () => { const g = garde(); return g ? entete(g.c.de, g.c.a) : ''; };
    const combien = k => { const f = X.dansListe(k); return D.all.reduce((n, x) => n + (f(x) ? 1 : 0), 0); };
    /** la liste suivante, quand celle-ci est vue → {k, t, n} */
    X.versSuite = () => { if (!garde() || !SUITE.includes(D.q)) return null; for (const k of SUITE.slice(SUITE.indexOf(D.q) + 1)) { const n = combien(k); if (n) return {k, n, t: TAS[k][1]()}; } return null; };
    /** ouvrir « Vérifier » sur l'une d'elles, au premier chapitre où il y a quelque chose */
    const ouvrir = X.versOuvre = k => { D.lis = false; X.liste(k); D.ch = undefined; D.step = 2; X.aller(2); };

    /* ═════════ sa carte : ce que disait l'ancienne version ═════════ */
    /** les lignes d'un tableau : changées, ajoutées, retirées */
    const combienL = z => [z.autres && pl(z.autres, 'ligne changée', 'lignes changées'), z.plus && pl(z.plus, 'ligne ajoutée', 'lignes ajoutées'), z.moins && pl(z.moins, 'ligne retirée', 'lignes retirées')].filter(Boolean);
    const ancienne = (v, liste) => (liste ? (v ? T('Depuis la version {v} :', {v}) : T('Depuis la version d’avant :')) : v ? T('Dans la version {v} :', {v}) : T('Dans la version d’avant :'));
    X.versAvant = x => {
        const g = garde(), L = g && !x.fant && g.ch.get(marque(x)); if (!L?.length) return ''; const li = L.map(z => (z[0] === '+' ? combienL({autres: z[3], plus: z[1], moins: z[2]}).map(t => `<li>${esc(t)}</li>`).join('') : z[0] === '=' ? `<li>${z[1] ? `<s>${esc(z[1])}</s>` : ''}${z[1] && z[2] ? ' → ' : z[2] ? '＋ ' : ''}${esc(z[2] || '')}</li>` : `<li>${esc(z[0] === '°' ? T('Degré') : T(z[0]))} : ${z[1] ? `<s>${esc(z[0] === '°' ? T(DEG[z[1]] || '?') : z[1])}</s>` : esc(T('rien'))}</li>`)).join('');
        return `<div class="dlu-up av"><b>${esc(ancienne(g.c.de, L.some(z => z[0] === '+')))}</b><ul>${li}</ul></div>`;
    };

    /* ═════════ le cadre « Version 2 → version 3 » ═════════ */
    const entete = (de, a) => `${de ? T('Version {v}', {v: de}) : T('Ancienne version')} → ${a ? T('version {v}', {v: a}) : T('nouvelle version')}`;
    const pageDe = (nv, x) => { const u = nv.R.model.blocks[x.ou[0].b].u; return nv.un.unit === 'page' ? T('p. {n}', {n: nb(u)}) : T('partie {n}', {n: nb(u)}); };
    /** avant de la suivre : les deux textes sont là */
    function bilanAvant(nv) {
        const {C, raw, R} = nv, de = D.doc.version || '', ann = X.annexes(raw.chap || []), garder = x => !X.O.sans.includes(x.s), neuves = new Set(C.neuves), L = {n1: [], n2: [], n3: [], n4: [], chg: C.changees.filter(z => garder(z.b)), parti: C.retirees.filter(garder)};
        for (const x of C.neuves) if (x.s !== 'gens' && garder(x)) L[sorte(x, ann.has(x.ch), de)].push(x);
        if (garder({s: 'gens'})) { const Q = X.quiFaire(R.model, raw); L.n4 = Q ? Q.tous.filter(p => gensNeuf(p, y => neuves.has(y))).map(p => p.x) : C.neuves.filter(x => x.s === 'gens'); } return {de, a: nv.about.version || '', L, nv};
    }
    /** après : ce qui reste à voir, liste par liste */
    function bilanApres() { const g = garde(); if (!g) return null; const L = {}; for (const k of SUITE) { const f = X.dansListe(k); L[k] = D.all.filter(f); } L.parti = g.c.p || []; return {de: g.c.de || '', a: g.c.a || '', L, total: D.all.reduce((o, x) => { const t = tas(x); if (t) o[t] = (o[t] || 0) + 1; return o; }, {})}; }
    const ligneChg = (z, p) => { const pris = sx(z.a).s === 'pris', d = z.d.filter(([F]) => F.k !== 'preuve'); return `<li>${z.b.ico || ''} ${esc(court(z.b.titre.replace(/\s*[.:]\s*$/, ''), 80))}${d.length || z.deg || combienL(z).length ? ' : ' : ''}${[...d.slice(0, 3).map(([F, G]) => { const [a, b] = M().ecart(G?.v || '', F.v, 80); return `${d.length > 1 || z.b.s === 'gens' ? esc(T(F.nom || '')) + ' ' : ''}<s>${esc(a || T('rien'))}</s> → <b>${esc(b || T('rien'))}</b>`; }), z.deg && `<s>${esc(T(DEG[z.a.deg] || 'rien'))}</s> → <b>${esc(T(DEG[z.b.deg] || 'rien'))}</b>`, ...combienL(z).map(esc)].filter(Boolean).join(' ; ')} <small>${esc(p)}</small>${pris ? ` <span class="dlu-st ask">${esc(T('déjà pris : tu décideras'))}</span>` : ''}</li>`; };
    const dit = (k, B) => { const L = B.L[k], pris = !B.nv ? 0 : k === 'chg' ? L.filter(z => sx(z.a).s === 'pris').length : 0; return k === 'maj' ? T('Tu les avais pris, et le document a changé. Rien ne bouge sans toi : mets à jour, ou garde ce que tu avais.')
        : k === 'n1' ? T('Ton document écrit lui-même « nouveau » ou « complété » à côté de ces titres : {l}. C’est ce que l’app montre en premier.', {l: [...new Set(L.map(x => x.et && String(x.et.v)).filter(Boolean))].sort((a, b) => parseFloat(a) - parseFloat(b)).map(v => T('version {v}', {v})).join(', ')})
        : k === 'n2' ? T(seul2 ? 'Ce que la version d’avant ne disait pas.' : 'Nouveau aussi, mais sans étiquette : à lire ensuite, chapitre par chapitre.') : k === 'n3' ? T('Nouveau, dans les annexes. Une longue liste s’ouvre d’un bloc dans « Tout un registre ».')
        : k === 'n4' ? T('La version d’avant ne les citait pas. Tu les retrouves aussi dans « Qui est qui ».') : k === 'chg' ? T('L’app montre l’avant et l’après. Elle rapproche deux lignes par leur cote, leur date et leurs mots.') + (pris ? ' ' + T('Tu en as déjà pris {n} : rien ne bouge sans toi.', {n: nb(pris)}) : '')
        : B.a ? T('Ce n’est plus dans le document. Ce que tu en avais pris reste dans l’app, avec la mention « n’est plus dans la version {v} ».', {v: B.a}) : T('Ce n’est plus dans le document. Ce que tu en avais pris reste dans l’app, et c’est dit.'); };
    function lignes(k, B, n) {
        const L = B.L[k]; if (k === 'parti') return L.slice(0, n).map(x => (B.nv ? [x.titre, wh(x.u), x.s, sx(x).s === 'pris'] : x)).map(([t, p, , pris]) => `<li><s>${esc(court(t, 110))}</s> <small>${esc(p)}</small>${pris ? ` <span class="dlu-st go">${esc(T('gardé dans l’app'))}</span>` : ''}</li>`).join('');
        if (B.nv) return k === 'chg' ? L.slice(0, n).map(z => ligneChg(z, pageDe(B.nv, z.b))).join('') : L.slice(0, n).map(x => `<li>${x.ico || ''} ${esc(court(x.titre, 110))} <small>${esc(pageDe(B.nv, x))}</small></li>`).join('');
        return L.slice(0, n).map(x => `<li>${x.ico || ''} ${esc(court(titre(x), 110))} <button type="button" class="dlu-p" data-go="${x.no}">${esc(wh(x.u))}</button></li>`).join('');
    }
    /** un fichier qui n'est pas la suite de celui-ci : dit avant que tu le suives */
    function alerte(nv) {
        const a = parseFloat(nv.about.version), b = parseFloat(D.doc.version), {C} = nv, suivies = C.pareilles + C.changees.length, avant = suivies + C.retirees.length;
        return avant > 9 && suivies < avant / 10 ? UI().notice('warn', T('Ce fichier ne ressemble pas à « {t} » : presque rien n’y est pareil. Vérifie que c’est bien une nouvelle version de ce document.', {t: court(D.doc.title, 80)})) : a < b ? UI().notice('warn', T('Ce fichier est la version {a}, plus ancienne que la version {b} que tu suis déjà.', {a: nv.about.version, b: D.doc.version})) : '';
    }
    let ouvert = '', plein = false;
    function cadre() {
        const el = $('vr'); if (!el || RO()) return; const nv = D.nv, B = nv ? (nv.B ||= bilanAvant(nv)) : bilanApres(); if (!B) { el.innerHTML = ''; return; } seul2 = nv ? !B.L.n1.length && !B.L.n3.length : seul2; if (!nv) X.versFilt();
        const K = [...SUITE, 'parti'].filter(k => (nv ? B.L[k]?.length : k === 'maj' || k === 'parti' ? B.L[k].length : B.total[k])); if (!K.includes(ouvert)) ouvert = K.find(k => B.L[k]?.length) || K[0] || ''; const L = B.L[ouvert] || [], n = plein ? PLEIN : MAX, reste = L.length;
        el.innerHTML = `<div class="dlu-nv"><p class="h"><b>🔁 ${esc(entete(B.de, B.a))}</b> <small>${esc(T('ce que tu avais déjà pris ne bouge pas'))}</small></p>${nv ? alerte(nv) : ''}${nv && M().fold(nv.about.titre) !== M().fold(D.doc.title) && nv.about.titre ? `<p class="t">« ${esc(court(nv.about.titre, 120))} »</p>` : ''}
${K.length ? `<div class="dlu-nt" data-n="${K.length}" style="--c:${K.length > 6 ? 4 : K.length};--m:${[0, 1, 2, 3, 2][K.length] || 3}">${K.map(k => `<button type="button" data-nvt="${k}" aria-pressed="${k === ouvert}"><b>${B.L[k].length ? nb(B.L[k].length) : '✓'}</b><span>${esc(TAS[k][1]())}</span></button>`).join('')}</div>
<div class="dlu-nx"><p>${esc(reste || nv ? dit(ouvert, B) : T('Tout est vu.'))}</p>${reste ? `<ul>${lignes(ouvert, B, n)}</ul>` : ''}${reste > n ? `<p>${plein ? esc(T('et {n} autres', {n: nb(reste - n)})) : `<button type="button" class="dlu-p" data-f="nvplus">＋ ${esc(T('et {n} autres', {n: nb(reste - n)}))}</button>`}</p>` : ''}${!nv && reste && ouvert !== 'parti' ? `<div class="dlu-row"><button type="button" class="button" data-vq="${ouvert}">${esc(reste > 1 ? T('Vérifier les {n}', {n: nb(reste)}) : T('Vérifier la proposition'))} →</button></div>` : ''}</div>` : `<div class="dlu-nx"><p>${esc(T('Rien n’a changé dans ce que l’app te propose.'))}</p></div>`}
${nv ? `<div class="dlu-row"><button type="button" class="button" data-f="vprend">${esc(T('Suivre cette version'))}</button><button type="button" class="button secondary" data-f="vnon">${esc(T('Garder l’ancienne'))}</button><small class="muted">${esc(nb(B.nv.C.pareilles) + ' ' + T('n’ont pas changé'))}</small></div>` : ''}</div>`;
    }
    X.versCadre = cadre;
    /** en tête de « Le document », tant qu'il reste des nouveautés à voir */
    X.versLigne = () => { const g = garde(); if (!g) return ''; X.versFilt(); const k = SUITE.find(k => combien(k)); if (!k) return ''; const n = combien('maj') + combien('n1') || combien(k); return `<div class="dlu-up nv"><b>🔁 ${esc(entete(g.c.de, g.c.a))}</b> <span>${esc(T('{n} à voir en premier', {n: nb(n)}))}</span> <span class="dlu-row"><button type="button" class="button small" data-vq="${k}">${esc(T('Voir ce qui est nouveau'))} →</button><button type="button" class="button secondary small" data-pas="3">${esc(T('Tout ce qui change'))}</button></span></div>`; };

    /* ═════════ donner une nouvelle version, la suivre, revenir ═════════ */
    async function versionFichier(file) {
        if (!file) return; const lu2 = $('lu2'), say = m => { if (lu2) lu2.innerHTML = m ? UI().spinner(m) : ''; }, doc = D.doc, la = () => D.doc === doc && !!X.root?.isConnected; say(T('Je lis le document…'));
        try {
            const f = await X.readFile(file, la); if (f.finger === doc.finger) { say(''); return toast(T('C’est exactement le même fichier : rien n’a changé.')); } let R = null; if (f.pdf) R = await f.lire(); else R = X.readText(f.data); if (!la()) return R.lecteur?.fermer();
            if (M().about(R.model).vide) { R.lecteur?.fermer(); throw new Error(T('Ce document n’a pas de texte.')); } say(T('Je compare les deux versions…')); await X.souffle(); await X.preparer(R, D.doc); if (!la()) return R.lecteur?.fermer(); const raw = X.extraire(R.model), C = await M().compareDoux(D.raw, raw, {A: D.model, B: R.model}, X.souffle); if (!la()) return R.lecteur?.fermer(); comparer(R, f, raw, C); say('');
        } catch (e) { say(''); const m = X.LIRE().dire(e); if (m) toast(m, 'error'); }
    }
    function comparer(R, f, raw = X.extraire(R.model), C = M().compare(D.raw, raw, {A: D.model, B: R.model})) {
        const un = X.unites(R.model, R.pdf), about = M().about(R.model); D.nv?.R?.lecteur?.fermer(); D.nv = {R, un, about, raw, C, f}; ouvert = ''; plein = false; cadre(); $('vr').scrollIntoView({block: 'nearest'});
    }
    /** ce qui est gardé avec le document : de quoi retrouver, plus tard, ce qui était nouveau et ce que disait l'ancienne version */
    function souvenir({C, about}) {
        const c = {}; for (const z of C.changees.slice(0, 1500)) { const l = [...z.d.slice(0, 12).map(([F, G]) => [court(F.nom || '', 80), court(M().ecart(G?.v || '', F.v, 300)[0], 400)]), ...(z.deg ? [['°', z.a.deg || '']] : []), ...(combienL(z).length ? [['+', z.plus || 0, z.moins || 0, z.autres || 0], ...(z.ex || []).map(([a, b]) => ['=', ...(a && b ? M().ecart(a, b, 160) : [court(a, 200), court(b, 200)])])] : [])]; for (const y of [z.b, z.par]) if (y) c[marque(y)] = l; }
        // très gros documents : l'avant s'abrège plutôt que d'empêcher de suivre la version (dlu_choix, lib/document_lu.php)
        const poids = () => JSON.stringify(c).length; for (const court2 of [l => l.filter(z => z[0] !== '='), l => l.slice(0, 4).map(z => (typeof z[1] === 'string' ? [z[0], court(z[1], 90)] : z)), () => []]) if (poids() > 700000) for (const k in c) c[k] = court2(c[k]);
        return {de: String(D.doc.version || ''), a: String(about.version || ''), n: C.neuves.slice(0, 20000).map(marque), c, p: C.retirees.slice(0, 500).map(x => [court(x.titre, 160), wh(x.u), x.s, sx(x).s === 'pris' ? 1 : 0])};
    }
    /** la première liste où il y a quelque chose : ce que tu avais pris et qui change, puis les passages étiquetés… */
    const debut = () => { const F = X.versFilt(), k = SUITE.find(k => F[k] && D.all.some(X.dansListe(k))); if (k) ouvrir(k); else { X.liste('reste'); D.step = 3; X.draw(); } };
    async function prendreVersion() {
        const {R, un, about, raw, C, f} = D.nv, chg = new Map(C.changees.map(z => [z.a, z])), neuf = souvenir(D.nv), moves = [], had = k => !!(D.st[k] && Object.keys(D.st[k]).length); for (const [a, b] of C.paires) if (had(a.key)) moves.push({from: a.key, to: b.key, maj: chg.has(a) ? 1 : 0}); D.libres.forEach(l => { if (M().find(R.model, l.ou.map(X.txt).join(' '), 1).length || l.ou.some(a => M().find(R.model, X.txt(a), 1).length)) moves.push({from: l.key, to: l.key, maj: 0}); }); const la = new Set(raw.map(x => x.key)); D.fant.forEach(x => { if (la.has(x.key) && !moves.some(m => m.to === x.key)) moves.push({from: x.key, to: x.key, maj: 0}); });
        const say = n => T(n ? 'Version {v} suivie. À revoir : {n}.' : 'Version {v} suivie.', {v: about.version || T('nouvelle'), n: pl(n, 'info déjà prise', 'infos déjà prises')}); ouvert = ''; plein = false;
        if (D.demo) {
            const old = {...D}, st = {}, rows = []; for (const [a, b] of C.paires) { const s = D.st[a.key]; if (!s) continue; const c = chg.has(a); st[b.key] = !c ? s : s.s === 'pris' ? {...s, maj: 1} : {...s, s: ''}; } for (const a of C.retirees) if (sx(a).s === 'pris') { st[a.key] = sx(a); rows.push({key: a.key, kind: a.s, title: titre(a), phrase: X.phraseDe(a), orphan: 1, degree: a.deg, file_page: a.u}); }
            Object.assign(D, {model: R.model, pdf: null, ...un, about, st, rows, libres: [], vues: new Set(), sel: null, pass: null, page: 1, q: 'reste', ch: undefined, lis: false, nv: null, doc: {...D.doc, title: about.titre, version: about.version, doc_date: about.date || '', choix: {...(D.doc.choix || {}), neuf}}}); X.batir(); debut();
            return X.annulable(say(Object.values(st).filter(s => s.maj).length), async () => { const chez = D.home; Object.assign(D, old, {home: chez, nv: null}); if (!chez) { X.relier(); X.draw(); } });
        }
        await X.flush(); const ids = f.pdf ? {media_id: f.same.media_id || await X.upload(f.file, D.doc.source_id)} : {textdoc_id: await X.garderTexte(f)}, id = D.doc.id; let RR = R; if (!f.pdf) { RR = X.readText((await api('textdoc', {id: ids.textdoc_id})).data); }
        const g = await post({op: 'version', id, ...ids, finger: f.finger, file_name: f.file.name, title: court(about.titre || D.doc.title, 400), version: about.version || '', doc_date: about.date || '', unit: un.unit, pages: un.n, words: about.mots || 0, total: raw.length, moves, neuf}); X.installer(RR, g.doc, g.items); X.accueilFiche(); debut();
        X.annulable(say(Object.values(D.st).filter(s => s.maj).length), async () => { await X.flush(); await post({op: 'version_back', id}); if (D.home) return X.home(); await X.openDoc(id, {fresh: 1, step: 3}); });
    }
    async function versionAvant() { const id = D.doc.id; await X.flush(); await post({op: 'version_back', id}); await X.openDoc(id, {fresh: 1, step: 3}); toast(T('Tu es revenu à la version d’avant.')); }

    Object.assign(X, {versionFichier, comparer});
    Object.assign(F2, {
        vf() { $('in2')?.click(); }, v3() { comparer({model: M().fromNodes(window.LCNDA_DOC_DEMO(3))}, {}); }, vprend: X.seul(prendreVersion), vback: X.seul(versionAvant),
        vnon() { D.nv?.R?.lecteur?.fermer(); D.nv = null; ouvert = ''; cadre(); }, nvplus() { plein = true; cadre(); },
        /** le document a changé, et tu gardes ce que tu avais pris */
        majnon() { const x = X.cur(), s = x && sx(x); if (!s?.maj) return; const poser = v => { D.st[x.key] = {...sx(x), maj: v}; X.mark(x); X.liste(D.q); X.draw(); }; X.suivante(); poser(undefined); X.annulable(T('Gardé comme c’était : {t}', {t: court(titre(x), 60)}), async () => { poser(1); X.allerA(x); }); }
    });
    const bind0 = X.bind; X.bind = root => {
        bind0(root);
        root.addEventListener('click', e => { const t = e.target.closest('[data-nvt], [data-vq]'); if (!t || !root.contains(t)) return; if (t.dataset.vq) return ouvrir(t.dataset.vq); ouvert = t.dataset.nvt; plein = false; cadre(); $('vr').querySelector(`[data-nvt="${ouvert}"]`)?.focus({preventScroll: true}); });
    };
})();
