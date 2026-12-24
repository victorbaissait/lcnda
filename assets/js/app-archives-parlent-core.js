/* LCNDA — 🗃 « Les archives qui parlent » : le cœur, sans navigateur (require() dans Node ; essai : tests/test-archives-parlent.js).
 * Une ligne d'archive recopiée → ce qu'elle prouve, ce qu'elle ferme, où aller ensuite, avec un degré : ✓ sûr · ≈ probable · 🔍 à chercher ·
 * ⚠ à vérifier. Maquette validée : docs/design/archives-qui-parlent.html. Écran : heritage-archives-parlent.js. Serveur : lib/archives_parlent.php.
 *  1. Le registre des lectures : ajouter(def) / avoir(clé) / toutes(). Une lecture = une définition (ses champs, ce qu'elle déduit, ses sources,
 *     ses réglages, ses « ＋ En plus », sa revue de toute la base). Les fichiers des lectures : app-archives-feu.js (9), -fisc.js (1, 2, 4, 6, 8, 23),
 *     -famille.js (11, 12, 14, 21, 22, 27), -terre.js (10, 13, 15, 16, 17, 24, 25, 26). Une définition qui manque ne casse rien.
 *  2. Les outils des lectures : dates d'actes (moteur du Tableur : calendrier républicain compris), années, âges, noms, fractions, phrases.
 *  3. lancer(def, valeurs, contexte) : les conclusions revues et bornées (une lecture qui se trompe ne casse pas l'écran).
 *  4. Le registre dessiné à plat (tableau ou texte aux mots surlignés) et le petit dessin (frise, arbre, échelle, côtés, plan, barres, chemin, courbe) :
 *     un modèle neutre → un SVG fait de morceaux nommés, le même dans la fenêtre et dans le vrai diagramme à redessiner.
 *  5. contexte(…) : la fiche d'où l'on vient (tout y est, vide si on ne sait pas) ; contexteExemple(def) : la famille inventée de « Voir un exemple ».
 *     Vérifier une définition, l'essayer dans Node : tests/archives-essai.js.
 * Rien n'est deviné : une date illisible, un âge impossible donnent « ⚠ à vérifier », jamais une fausse certitude. */
(function (root, make) {
    const M = make(root);
    if (typeof module === 'object' && module.exports) module.exports = M;
    root.LCNDA_ARCHIVES_PARLENT = root.LCNDA_ARCHIVES_PARLENT || M;
})(typeof window !== 'undefined' ? window : globalThis, root => {
    'use strict';
    const node = typeof module === 'object' && typeof require === 'function';
    const I = () => root.LCNDA_I18N || (node ? require('./app-i18n.js') : null);
    const T = (s, v) => { const i = I(); return i ? i.t(s, {ctx: 'archives', ...v}) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)); }; // 🌐 app-i18n.js
    const plural = (n, one, many) => { const i = I(); return i?.plural ? i.plural(n, one, many) : `${n} ${Math.abs(n) < 2 ? one : many || one + 's'}`; };
    /** un courrier part dans un service français : son texte reste en français, même si l'écran est dans une autre langue */
    const enFr = fn => { const i = I(); return i?.enFrancais ? i.enFrancais(fn) : fn(); }, courrier = fn => ({a: 'courrier', ...enFr(fn)});
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const arr = v => (Array.isArray(v) ? v : []);
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const court = (s, n) => { const x = String(s ?? '').replace(/\s+/g, ' ').trim(); return x.length > n ? `${x.slice(0, n - 1)}…` : x; };
    const copie = v => JSON.parse(JSON.stringify(v ?? null));
    const SHEET = () => root.LCNDA_SHEET || (node ? require('./app-tableur-engine.js') : null);

    /* ═════════ 1. le registre des lectures ═════════ */
    const DEGRES = {sur: ['✓', 'sûr'], prob: ['≈', 'probable'], voir: ['🔍', 'à chercher'], att: ['⚠', 'à vérifier']};
    const FAMILLES = [['actes', '📜', 'Les actes de naissance, de mariage et de décès'], ['fisc', '🧾', 'Le fisc et le bureau de l’enregistrement'], ['justice', '⚖️', 'La justice et la famille'],
        ['terre', '🌾', 'Les terres et les maisons'], ['listes', '📋', 'Les listes d’habitants et d’impôts'], ['armee', '🪖', 'L’armée']];
    const POUR = {personne: ['👤', 'Une personne'], couple: ['💍', 'Un couple'], lieu: ['📍', 'Un lieu'], terre: ['🌾', 'Une terre']};
    const defs = new Map();
    /** une lecture de plus ; la même clé deux fois : la première reste (un fichier chargé deux fois ne double rien) */
    function ajouter(def) {
        if (!def || typeof def !== 'object' || !/^[a-z][a-z0-9]{1,23}$/.test(String(def.cle || ''))) throw new Error('archives : clé de lecture invalide');
        if (!defs.has(def.cle)) defs.set(def.cle, def);
        return defs.get(def.cle);
    }
    const avoir = cle => defs.get(String(cle || '')) || null;
    /** celles qui peuvent servir : une définition pas finie n'arrive jamais à l'écran */
    const toutes = () => [...defs.values()].filter(d => d.titre && typeof d.lire === 'function' && (Array.isArray(d.champs) || typeof d.champs === 'function')).sort((a, b) => (Number(a.n) || 99) - (Number(b.n) || 99));

    /* ═════════ 2. les outils des lectures ═════════ */
    const plat = s => String(s ?? '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`]/g, '\'').replace(/\s+/g, ' ').trim();
    /** les mots seulement, pour comparer : « Mazaud, Pierre » et « mazaud pierre » */
    const cle = s => plat(s).replace(/[^a-z0-9]+/g, ' ').trim();
    const nf = n => { const i = I(); return i?.fmtNumber ? i.fmtNumber(Number(n) || 0) : (Number(n) || 0).toLocaleString('fr-FR'); };
    /** « a », « a et b », « a, b et c » */
    const et = l => { const a = arr(l).filter(x => String(x ?? '') !== ''); return a.length < 2 ? a.join('') : T('{a} et {b}', {a: a.slice(0, -1).join(', '), b: a[a.length - 1]}); };
    const nombre = v => { const s = String(v ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'); if (!/\d/.test(s)) return null; const n = Number(s.replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? n : null; };
    /** une date écrite comme dans un acte → {y, m, d, prec: 'jour'|'mois'|'année', kind: ''|'vers'|'avant'|'après'|'entre', from, to, label, rep} ; null si vide ou illisible */
    function date(raw) {
        const s = String(raw ?? '').trim(); if (!s) return null; let r = null;
        try { r = SHEET()?.readActDate?.(s, {}) || null; } catch (_) { r = null; }
        if (!r && /^\d{4}$/.test(s)) r = {y: Number(s), prec: 'année', kind: '', label: s};
        return r && !r.error && Number.isFinite(r.y) ? r : null;
    }
    /** l'année (nombre) d'une année ou d'une date écrite ; 0 si on ne sait pas */
    const an = raw => { if (typeof raw === 'number') return Number.isInteger(raw) && raw > 0 && raw < 3000 ? raw : 0; const d = date(raw); return d ? d.y : 0; };
    /** pourquoi une date écrite ne se lit pas : '' (vide ou juste), sinon la phrase */
    const pasDate = raw => (!String(raw ?? '').trim() || date(raw) ? '' : T('Je ne comprends pas cette date (exemples : 7 mai 1812, vers 1784, an II).'));
    const utc = d => Date.UTC(d.y, (d.m || 1) - 1, d.d || 1);
    /** une date plus des jours, des mois, des années → une date (le 31 janvier + 1 mois = le 28 ou 29 février) */
    function decaler(d, {jours = 0, mois = 0, ans = 0} = {}) {
        if (!d) return null; const p = d.prec || (d.d ? 'jour' : d.m ? 'mois' : 'année');
        const x = new Date(Date.UTC(d.y + ans, (d.m || 1) - 1 + mois, 1)), fin = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate();
        x.setUTCDate(Math.min(d.d || 1, fin) + jours);
        const o = {y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate(), prec: p, kind: ''}; if (p !== 'jour') delete o.d; if (p === 'année') delete o.m;
        o.label = dit(o); return o;
    }
    /** des jours entre deux dates (b - a) ; null si l'une n'est pas complète */
    const jours = (a, b) => (a?.d && b?.d ? Math.round((utc(b) - utc(a)) / 864e5) : null);
    /** des mois entiers entre deux dates (b - a) ; null sans le mois */
    const mois = (a, b) => (a?.m && b?.m ? (b.y - a.y) * 12 + (b.m - a.m) - (a.d && b.d && b.d < a.d ? 1 : 0) : null);
    /** « 7 mai 1812 », « mai 1812 », « 1812 », dans la langue de l'app */
    function dit(d) {
        if (!d) return ''; if (typeof d === 'number') return String(d);
        const i = I(), o = d.d ? {day: 'numeric', month: 'long', year: 'numeric'} : d.m ? {month: 'long', year: 'numeric'} : null; if (!o) return String(d.y);
        const t = new Date(Date.UTC(d.y, d.m - 1, d.d || 1, 12));
        if (i?.fmtDate && i.lang && i.lang !== 'fr') return i.fmtDate(t, {...o, timeZone: 'UTC'});
        const s = t.toLocaleDateString('fr-FR', {...o, timeZone: 'UTC'}); return d.d === 1 ? s.replace(/^1 /, '1er ') : s;
    }
    /** une date recopiée d'un registre (« 8 mai 1762 »), dite dans la langue de l'écran ; en français, telle qu'elle est écrite */
    const dateLue = t => { const i = I(), d = i?.lang && i.lang !== 'fr' ? date(t) : null; return d ? dit(d) : String(t ?? '').trim(); };
    /** des années → des plages : [1811, 1812, 1813, 1820] → [[1811, 1813], [1820, 1820]] */
    const plages = l => { const r = []; for (const y of [...new Set(arr(l).map(Number))].sort((a, b) => a - b)) { const d = r[r.length - 1]; if (d && d[1] === y - 1) d[1] = y; else r.push([y, y]); } return r; };
    /** « Tulle, ou Brive, ou Ussel » */
    const ouBien = l => l.reduce((a, b) => (a ? T('{a}, ou {b}', {a, b}) : b), '');
    /** « en 1812 », « entre 1811 et 1815, ou en 1820 » */
    const entre = l => ouBien(plages(l).map(([a, b]) => (a === b ? T('en {y}', {y: String(a)}) : T('entre {a} et {b}', {a: String(a), b: String(b)}))));
    /** l'écriture d'une date à ranger dans l'arbre, comprise par l'app en toute langue : 'entre 1814 et 1829', 'avant 1829', 'vers 1806', 'après 1814' */
    const dateEntre = (a, b) => (a === b ? String(a) : `entre ${a} et ${b}`), dateAvant = y => `avant ${y}`, dateApres = y => `après ${y}`, dateVers = y => `vers ${y}`;
    const RECENSEMENTS = [1836, 1841, 1846, 1851, 1856, 1861, 1866, 1872, 1876, 1881, 1886, 1891, 1896, 1901, 1906, 1911, 1921, 1926, 1931, 1936];
    /** le nom de famille et le prénom d'un nom écrit : « Mazaud Pierre », « Pierre MAZAUD », « la veuve Durand » → {first, last, veuve, heritiers, n} */
    function nom(ecrit) {
        let s = String(ecrit ?? '').replace(/\s+/g, ' ').trim(); const o = {first: '', last: '', veuve: false, heritiers: false, n: s}; if (!s) return o;
        const h = /^(?:les\s+)?(?:h[ée]ritiers?|hoirs?|enfants?)\s+(?:de\s+|d[’']|du\s+|des\s+)?(?:feu[e]?\s+)?/i, w = /^(?:la\s+)?(?:veuve|vve|ve)\.?\s+(?:de\s+|d[’']|du\s+)?(?:feu[e]?\s+)?/i;
        if (h.test(s)) { o.heritiers = true; s = s.replace(h, ''); } if (w.test(s)) { o.veuve = true; s = s.replace(w, ''); }
        const p = s.split(' ').filter(Boolean), caps = p.filter(x => x.length > 1 && x === x.toUpperCase() && x !== x.toLowerCase());
        if (caps.length && caps.length < p.length) { o.last = caps.join(' '); o.first = p.filter(x => !caps.includes(x)).join(' '); } // « Pierre MAZAUD » : les capitales disent le nom
        else { o.last = p[0] || ''; o.first = p.slice(1).join(' '); }                                                                 // « Mazaud Pierre » : comme dans les registres
        return o;
    }
    const nomAffiche = o => [o.first, String(o.last || '').toUpperCase()].filter(Boolean).join(' ');
    const pgcd = (a, b) => (b ? pgcd(b, a % b) : Math.abs(a) || 1);
    /** les fractions des parts : lireFraction('1/3') → {n: 1, d: 3} ; somme([…]) ; ecrireFraction({n, d}) → '1/3' */
    const lireFraction = s => { const m = /^\s*(\d{1,6})\s*\/\s*(\d{1,6})\s*$/.exec(String(s ?? '')); if (m && Number(m[2])) return reduire(Number(m[1]), Number(m[2])); const n = /^\s*(\d{1,3})\s*$/.exec(String(s ?? '')); return n ? {n: Number(n[1]), d: 1} : null; };
    const reduire = (n, d) => { const k = pgcd(n, d); return {n: n / k, d: d / k}; };
    const somme = l => arr(l).filter(Boolean).reduce((a, b) => reduire(a.n * b.d + b.n * a.d, a.d * b.d), {n: 0, d: 1});
    const ecrireFraction = f => (f ? (f.d === 1 ? String(f.n) : `${f.n}/${f.d}`) : '');
    /** la phrase au masculin, au féminin, ou quand on ne sait pas : selon(personne, 'Il est mort', 'Elle est morte', 'Cette personne est morte') */
    const selon = (p, m, f, u) => { const g = typeof p === 'string' ? p : p?.gender; return g === 'male' || g === 'm' ? m : g === 'female' || g === 'f' ? f : u ?? m; };

    /* ═════════ 3. lire : les conclusions, revues et bornées ═════════ */
    const ACTIONS = ['piste', 'fermer', 'regarde', 'evt', 'personne', 'lien', 'nom', 'note', 'question', 'hypothese', 'vu', 'courrier', 'lire', 'aller', 'copier', 'moi'];
    /** ce qui s'écrit dans l'arbre (toujours avec un oui, et « ↶ Annuler ») */
    const ECRIT = ['evt', 'personne', 'lien', 'nom', 'note'];
    /** une conclusion : C('sur', 'mort', 'Mort entre 1814 et 1829', 'En vie au mariage de Marie, « feu » à celui de Pierre.', {preuve, actions}) */
    const C = (degre, id, titre, phrase = '', o = {}) => ({degre, id, titre, phrase, ...obj(o)});
    /** les champs d'une lecture : un tableau, ou une fonction (valeurs, contexte) */
    const champs = (def, v = {}, ctx = {}) => { const f = typeof def?.champs === 'function' ? def.champs(v, ctx) : def?.champs; return arr(f).filter(x => x && typeof x === 'object'); };
    /** la valeur d'un champ, remise dans sa forme (rien n'est inventé : vide reste vide) */
    function valeur(f, x) {
        switch (f.t) {
            case 'case': return x === true || x === 1 || x === '1' || x === 'true';
            case 'cases': { const ok = arr(f.choix).map(c => String(arr(c)[0])); return arr(x).map(String).filter((k, i, a) => ok.includes(k) && a.indexOf(k) === i); }
            case 'choix': { const ok = arr(f.choix).map(c => String(arr(c)[0])); return ok.includes(String(x ?? '\0')) ? String(x) : ok.includes(String(f.def ?? '\0')) ? String(f.def) : f.vide ? '' : ok[0] ?? ''; }
            case 'annee': { const n = Number(x); return x !== '' && x != null && Number.isInteger(n) && n >= 1000 && n <= 2100 ? n : ''; }
            case 'nombre': { const n = nombre(x); if (n == null) return ''; return Math.min(Number(f.max ?? 1e9), Math.max(Number(f.min ?? -1e9), n)); }
            case 'personne': case 'commune': { const o = obj(x); if (typeof x === 'string') return {id: 0, n: court(x, 160)}; const id = Math.max(0, Math.floor(Number(o.id) || 0)); return {id, n: court(o.n, 160), ...(id && f.t === 'personne' ? {kind: 'person'} : {})}; } // kind : la fiche citée suit une fusion, et reste cachée aux invités si elle doit l'être
            case 'lignes': return arr(x).slice(0, Number(f.max) || 40).map(r => ({...Object.fromEntries(arr(f.cols).filter(c => c?.k).map(c => [c.k, valeur(c, obj(r)[c.k] !== undefined ? obj(r)[c.k] : c.def)])), ...(/^[a-z0-9]{1,12}$/i.test(String(obj(r).id ?? '')) ? {id: String(r.id)} : {})})); // id : donné par l'écran, le même tant que la ligne existe
            case 'long': return String(x ?? '').slice(0, Number(f.max) || 4000);
            default: return String(x ?? '').replace(/\s+/g, ' ').slice(0, Number(f.max) || 300);
        }
    }
    /** les valeurs d'une lecture, dans l'ordre de ses champs (une valeur absente prend la valeur de départ du champ) */
    function valeurs(def, v = {}, ctx = {}) {
        const src = obj(v), out = {}; const list = champs(def, src, ctx);
        for (const f of list) if (f.k) out[f.k] = valeur(f, src[f.k] !== undefined ? src[f.k] : f.def);
        for (const k of Object.keys(src)) if (!(k in out) && /^[a-z][a-z0-9_]{0,23}$/i.test(k)) out[k] = src[k]; // un champ caché pour l'instant garde ce qu'on y a écrit
        return out;
    }
    /** les réglages d'une lecture : ceux de départ, puis ceux de l'utilisateur */
    function reglages(def, mine = {}) {
        const out = {}, m = obj(mine); for (const f of arr(def?.reglages)) if (f?.k) out[f.k] = valeur(f, m[f.k] !== undefined ? m[f.k] : f.def); return out;
    }
    /** de qui parle une action : 'moi' (la personne de la lecture), 'pere', 'mere', 'conjoint', ou un numéro (0 : pas encore de fiche) ; sans rien : 'moi' */
    const QUI = ['qui', 'de', 'avec'];
    const sansId = {n: 0};
    function propre(c) {
        const x = obj(c); if (!x.titre && !x.phrase) return null;
        const o = {id: /^[a-z][a-z0-9_-]{0,39}$/i.test(String(x.id || '')) ? String(x.id) : `c${++sansId.n}`, degre: DEGRES[x.degre] ? x.degre : 'att', titre: court(x.titre, 200), phrase: String(x.phrase ?? '').trim().slice(0, 1200), preuve: court(x.preuve, 400)};
        o.actions = arr(x.actions).filter(a => a && ACTIONS.includes(a.a)).slice(0, 12).map((a, i) => { const y = {...a, i}; for (const k of QUI) if (k in y && y[k] == null) y[k] = 0; return y; }); // « qui: ctx.pere?.id » sans fiche → 0 : à choisir ou à créer, jamais la personne d'à côté
        if (x.mini) o.mini = true;
        return o;
    }
    /** {conclusions, phrase, erreur} : une lecture qui se trompe rend une seule ligne « à vérifier », jamais un écran cassé */
    function lancer(def, v, ctx = {}) {
        sansId.n = 0; if (!def?.lire) return {conclusions: [], phrase: '', erreur: ''};
        const c = {...ctx, R: ctx.R || reglages(def, {})}; let r = null;
        try { r = obj(def.lire(valeurs(def, v, c), c)); }
        catch (e) { return {conclusions: [propre({degre: 'att', id: 'panne', titre: T('Cette lecture n’a pas pu se faire'), phrase: T('Relis ce que tu as écrit. Rien n’est perdu.')})], phrase: '', erreur: String(e?.stack || e)}; }
        const seen = new Set(), l = arr(r.conclusions).filter(Boolean).map(propre).filter(Boolean).filter(x => { if (seen.has(x.id)) x.id = `${x.id}-${seen.size}`; seen.add(x.id); return true; }).slice(0, 30);
        return {conclusions: l, phrase: String(r.phrase ?? '').trim().slice(0, 3000), note: String(r.note ?? '').trim().slice(0, 1200), erreur: ''};
    }

    /* ═════════ 4. le registre à plat, le petit dessin ═════════ */
    const nb = s => String(s ?? '').replace(/ (?=[:;?!»%])/g, '\u00a0').replace(/« /g, '«\u00a0');
    /** le registre : {cols: [[titre, largeur], …], lignes: [[…], …], hl: 0} ou {texte: 'Du 28 juin, [[Jean Durand]]…'} → HTML sûr */
    function registreHtml(r) {
        return (Array.isArray(r) ? r : [r]).filter(Boolean).map(x => {
            const cap = x.titre ? `<figcaption>${nb(esc(x.titre))}</figcaption>` : '', mots = s => String(s ?? '').split(/(\[\[[\s\S]*?\]\])/).map(b => (b.startsWith('[[') && b.endsWith(']]') ? (b.length > 4 ? `<mark>${nb(esc(b.slice(2, -2)))}</mark>` : '') : nb(esc(b)))).join('');
            if (x.texte != null) return `<figure class="apa-reg">${cap}<p>${mots(x.texte)}</p></figure>`;
            const cols = arr(x.cols).map(c => (Array.isArray(c) ? c : [c, 100])), sum = cols.reduce((a, c) => a + (Number(c[1]) || 100), 0) || 1, hl = arr(x.hl).length ? arr(x.hl).map(Number) : [Number(x.hl ?? -1)];
            return `<figure class="apa-reg">${cap}<div class="apa-regt"><table><thead><tr>${cols.map(c => `<th scope="col" style="width:${((Number(c[1]) || 100) / sum * 100).toFixed(1)}%">${nb(esc(c[0]))}</th>`).join('')}</tr></thead><tbody>${arr(x.lignes).map((l, j) => `<tr${hl.includes(j) ? ' class="is-hl"' : ''}>${cols.map((c, i) => `<td>${mots(arr(l)[i])}</td>`).join('')}</tr>`).join('')}</tbody></table></div></figure>`;
        }).join('');
    }

    /* ═════════ 5. le contexte d'une lecture : la fiche d'où l'on vient, ou la famille inventée de l'exemple ═════════ */
    const fait = x => { const o = obj(x); return {y: Number(o.y) || an(o.date) || 0, date: String(o.date ?? (o.y || '')), lieu: String(o.lieu ?? ''), lieu_id: Number(o.lieu_id) || 0}; };
    /** une personne du contexte, complète : ce qu'on ne sait pas est vide (y = 0), jamais absent */
    function mini(p) {
        if (!p || typeof p !== 'object') return null; const o = {...p}; if (o.n && !o.last && !o.first) Object.assign(o, (({first, last}) => ({first, last}))(nom(o.n)));
        return {...o, id: Number(o.id) || 0, first: String(o.first ?? ''), last: String(o.last ?? ''), n: String(o.n || nomAffiche(o)), gender: String(o.gender ?? ''), naissance: fait(o.naissance), deces: fait(o.deces), metier: String(o.metier ?? '')};
    }
    /** contexte({personne, conjoint, pere, mere, lieu, terre, gens, src, R, ligne}) : tout y est, vide si on ne le donne pas */
    function contexte(o = {}) {
        const x = obj(o), P = mini(x.personne), c = {...x, personne: P, conjoint: mini(x.conjoint), pere: mini(x.pere), mere: mini(x.mere), lieu: x.lieu ? {id: 0, n: '', dep: '', insee: '', lat: null, lon: null, ...x.lieu} : null, terre: x.terre || null,
            src: {arch: '', cote: '', reg: '', page: '', img: '', url: '', mid: 0, dit: '', ...obj(x.src)}, ligne: x.ligne || null, annee: Number(x.annee) || new Date().getFullYear(), G: obj(x.G)};
        if (P) { for (const k of ['conjoints', 'enfants', 'fratrie', 'grands']) P[k] = arr(P[k]).map(m => ({...mini(m), ...(k === 'conjoints' ? {union: fait(m.union)} : {}), ...(k === 'enfants' ? {unions: arr(m.unions)} : {})})); P.evts = arr(P.evts); }
        c.gens = Object.fromEntries(Object.entries(obj(x.gens)).map(([k, m]) => [k, mini(m)]));
        for (const m of [P, c.conjoint, c.pere, c.mere, ...(P ? [...P.conjoints, ...P.enfants, ...P.fratrie, ...P.grands] : [])]) if (m?.id && !c.gens[m.id]) c.gens[m.id] = m;
        c.nom = x.nom || (P ? P.n : '') || T('cette personne');
        return c;
    }
    /** la famille inventée des exemples (jamais une vraie personne) */
    const famille = () => ({nom: 'Pierre MAZAUD', lieu: {id: 0, n: 'Villeneuve'}, exemple: true, personne: {id: 0, first: 'Pierre', last: 'MAZAUD', gender: 'male', metier: 'cultivateur', naissance: {y: 1850, date: '3 mars 1850', lieu: 'Villeneuve'}, deces: {y: 1921, date: '12 mai 1921', lieu: 'Villeneuve'},
        conjoints: [{first: 'Louise', last: 'VALOMBRE', gender: 'female', naissance: {y: 1855}, deces: {y: 1930}, union: {y: 1874, date: '8 février 1874', lieu: 'Villeneuve'}}],
        enfants: [{first: 'Henri', last: 'MAZAUD', gender: 'male', naissance: {y: 1876}, unions: [{y: 1902, date: '1902', avec: {id: 0, n: 'Suzanne DURAND'}}]}, {first: 'Rose', last: 'MAZAUD', gender: 'female', naissance: {y: 1879}, unions: []}],
        fratrie: [{first: 'Anne', last: 'MAZAUD', gender: 'female', naissance: {y: 1853}}],
        grands: [{first: 'Antoine', last: 'MAZAUD', gender: 'male', naissance: {y: 1790}, deces: {y: 1861}, cote: 'pere'}, {first: 'Marguerite', last: 'LACOMBE', gender: 'female', cote: 'pere'}],
        evts: [{tag: 'BIRT', t: 'Naissance', y: 1850, date: '3 mars 1850', lieu: 'Villeneuve', texte: ''}, {tag: 'DEAT', t: 'Décès', y: 1921, date: '12 mai 1921', lieu: 'Villeneuve', texte: ''}]},
    pere: {first: 'Jean', last: 'MAZAUD', gender: 'male', naissance: {y: 1820}, deces: {y: 1889}}, mere: {first: 'Marie', last: 'DURAND', gender: 'female', naissance: {y: 1825}}});
    /** le contexte de « Voir un exemple » : celui de la lecture (exempleCtx), sinon la famille inventée */
    const contexteExemple = (def, plus = {}) => contexte({...(typeof def?.exempleCtx === 'function' ? def.exempleCtx() : famille()), exemple: true, ...plus});

    const api = {ajouter, avoir, toutes, DEGRES, FAMILLES, POUR, ACTIONS, ECRIT, C, champs, valeur, valeurs, reglages, lancer, registreHtml, contexte, contexteExemple, famille, mini,
        T, plural, enFr, courrier, esc, arr, obj, copie, plat, cle, nf, et, nombre, court, nb, date, an, pasDate, decaler, jours, mois, dit, dateLue, plages, ouBien, entre, dateEntre, dateAvant, dateApres, dateVers, RECENSEMENTS, nom, nomAffiche,
        lireFraction, reduire, somme, ecrireFraction, selon};
    return api;
});
