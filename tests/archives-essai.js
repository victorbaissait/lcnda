/* LCNDA — 🗃 « Les archives qui parlent » : vérifier et essayer une lecture dans Node, sans navigateur ni serveur (sauf --revue et --question).
 *   node tests/archives-essai.js                      toutes les lectures : ce qui manque, l'exemple, chaque champ vidé un par un
 *   node tests/archives-essai.js feu                  une seule, avec toutes ses conclusions en texte
 *   … --v '{"annee":1829}' --r '{"marge":5}' --ctx vide|famille|'{…}'   tes valeurs, tes réglages, ton contexte
 *   … --svg dossier                                   ses dessins à plat (520 et 300 px, clair et sombre) dans une page
 *   … --revue                                         sa revue de toute la base, sur la famille d'essai (tests/robot-maladroit.js)
 *   … --question nom '{…}'                            une question au serveur, sur la famille d'essai
 * Dans un essai : const E = require('./archives-essai.js'); E.charger(); E.verifier(def) → [ce qui manque]; E.K.lancer(def, valeurs, E.K.contexte({…})). */
'use strict';
const fs = require('fs'), path = require('path'), JS = path.join(__dirname, '../assets/js');
const K = require(path.join(JS, 'app-archives-parlent-dessin.js'));
const FICHIERS = ['feu', 'fisc', 'famille', 'terre'];
/** charge toutes les lectures ; un fichier absent ou vide ne gêne pas les autres, un fichier faux le dit */
function charger() { const err = []; for (const f of FICHIERS) { const p = path.join(JS, `app-archives-${f}.js`); if (fs.existsSync(p)) { try { require(p); } catch (e) { err.push(`${f} : ${e.message}`); } } } return err; }

const TYPES = ['texte', 'long', 'date', 'annee', 'nombre', 'choix', 'case', 'cases', 'lignes', 'personne', 'commune', 'intertitre'];
const BESOIN = {piste: ['t'], fermer: ['t', 'p'], regarde: ['acte'], evt: ['qui', 'tag'], personne: ['lien'], lien: ['de', 'avec', 'lien'], nom: ['last'], note: ['p'], question: ['t'], hypothese: ['t'], vu: ['ou'], courrier: ['objet', 'lettre'], lire: ['cle'], aller: [], copier: ['texte'], moi: ['t', 'faire']};
const ACTES = ['birth', 'parents', 'marriage', 'contract', 'military', 'census', 'death', 'succession'];
/** tout ce qui manque ou ne va pas dans une définition : une phrase par défaut ([] = bonne) */
function verifier(def) {
    const E = [], dit = (ok, m) => { if (!ok) E.push(m); }, s = v => typeof v === 'string' && v.trim() !== '';
    for (const k of ['ico', 'titre', 'aide', 'plus', 'moins']) dit(s(def[k]), `${k} : manque`);
    dit(Number.isInteger(def.n), 'n : le numéro de l’idée'); dit(K.FAMILLES.some(f => f[0] === def.famille), `famille : ${K.FAMILLES.map(f => f[0]).join(', ')}`);
    dit(K.arr(def.pour).length && def.pour.every(p => K.POUR[p]), 'pour : personne, couple, lieu, terre'); dit(Array.isArray(def.annees) && def.annees.length === 2 && def.annees[0] < def.annees[1], 'annees : [de, à]');
    dit(String(def.aide || '').length <= 150, 'aide : 150 lettres au plus'); dit(String(def.titre || '').length <= 60, 'titre : 60 lettres au plus');
    for (const f of ['exemple', 'lire', 'registre']) dit(typeof def[f] === 'function', `${f} : une fonction`);
    dit(K.arr(def.sources).length, 'sources : au moins une loi ou un livre'); K.arr(def.sources).forEach(x => dit(s(x.t) && typeof x.sur === 'boolean' && (!x.url || /^https:\/\//.test(x.url)), `sources « ${x.t} » : t, sur (vrai ou faux), url en https`));
    dit(K.arr(def.reglages).length >= 2, 'reglages : au moins deux (la demande : « ultra personnalisable »)');
    const lit = (l, ou) => { const vus = new Set(); for (const f of l) {
        dit(TYPES.includes(f.t), `${ou}.${f.k || f.l} : type inconnu (${f.t})`); if (f.t === 'intertitre') { dit(s(f.l), `${ou} : intertitre sans texte`); continue; }
        dit(/^[a-z][a-z0-9_]{0,23}$/.test(String(f.k || '')), `${ou} : clé « ${f.k} »`); dit(!vus.has(f.k), `${ou} : clé « ${f.k} » en double`); vus.add(f.k); dit(s(f.l), `${ou}.${f.k} : libellé (l)`);
        if (['choix', 'cases'].includes(f.t)) dit(K.arr(f.choix).length > 1 && f.choix.every(c => Array.isArray(c) && s(c[1])), `${ou}.${f.k} : choix [[clé, libellé, aide]]`);
        if (f.t === 'lignes') { dit(K.arr(f.cols).length, `${ou}.${f.k} : cols`); lit(K.arr(f.cols), `${ou}.${f.k}`); }
    } };
    const ex = typeof def.exemple === 'function' ? def.exemple() : {}, ctx = K.contexteExemple(def, {R: K.reglages(def, {})}), F = K.champs(def, ex, ctx);
    lit(F, 'champs'); lit(K.arr(def.reglages), 'reglages');
    for (const f of K.arr(def.reglages)) dit(f.def !== undefined, `reglages.${f.k} : valeur de départ (def)`);
    const cles = new Set(F.map(f => f.k)); for (const k of Object.keys(ex)) dit(cles.has(k), `exemple.${k} : pas un champ`);
    const net = K.valeurs(def, ex, ctx); for (const f of F) if (f.k && ex[f.k] !== undefined && !['lignes', 'personne', 'commune'].includes(f.t)) dit(JSON.stringify(net[f.k]) === JSON.stringify(ex[f.k]), `exemple.${f.k} : ${JSON.stringify(ex[f.k])} n’est pas une valeur de ce champ`);
    const essai = (v, c, quoi) => {
        const r = K.lancer(def, v, c); if (r.erreur) { E.push(`${quoi} : lire() se trompe : ${r.erreur.split('\n').slice(0, 2).join(' ')}`); return r; }
        const ids = r.conclusions.map(x => x.id); dit(ids.every(i => !/^c\d+$/.test(i)), `${quoi} : une conclusion sans id stable`);
        for (const x of r.conclusions) for (const a of x.actions) {
            for (const k of ['qui', 'de', 'avec']) if (a[k] != null) dit(['moi', 'pere', 'mere', 'conjoint'].includes(a[k]) || Number.isInteger(a[k]), `${quoi} : ${x.id}, ${k} = ${a[k]}`);
            for (const k of BESOIN[a.a] || []) dit(a[k] != null && a[k] !== '', `${quoi} : ${x.id}, action ${a.a} sans ${k}`);
            if (a.a === 'regarde') dit(ACTES.includes(a.acte), `${quoi} : ${x.id}, acte inconnu ${a.acte}`); if (a.a === 'evt') dit(/^[A-Z_]{3,8}$/.test(a.tag || ''), `${quoi} : ${x.id}, tag ${a.tag}`);
            if (a.a === 'evt' && a.date && !/^(entre \d{3,4} et \d{3,4}|avant .+|après .+|vers .+|.*\d{3,4}.*|.*an [IVX]+.*)$/i.test(a.date)) E.push(`${quoi} : ${x.id}, date « ${a.date} »`);
            if (a.a === 'personne' || a.a === 'lien') dit(['parent', 'child', 'spouse'].includes(a.lien), `${quoi} : ${x.id}, lien ${a.lien}`);
        }
        const tout = [r.phrase, r.note, ...r.conclusions.flatMap(x => [x.titre, x.phrase, x.preuve])].join(' ');
        dit(!/undefined|\bNaN\b|\[object|\{\w+\}|\bnull\b/.test(tout), `${quoi} : ${(tout.match(/.{0,40}(undefined|\bNaN\b|\[object|\{\w+\}|\bnull\b).{0,30}/) || [''])[0]}`); dit(!/'/.test(tout.replace(/&#39;/g, '')), `${quoi} : apostrophe droite dans une phrase`);
        dit(!/fiche n°|Personne #/.test(tout), `${quoi} : « fiche n° »`); return r;
    };
    const a = essai(ex, ctx, 'exemple'); dit(a.conclusions.length > 0, 'exemple : aucune conclusion'); dit(s(a.phrase), 'exemple : pas de phrase pour le rapport');
    const dessine = (v, c, quoi) => {
        const cc = {...c, R: c.R || K.reglages(def, {})}, vv = K.valeurs(def, v, cc);
        for (const f of ['registre', 'dessin', 'diagramme', 'remplir']) if (typeof def[f] === 'function') { try { const r = f === 'remplir' ? def.remplir(cc) : def[f](vv, cc); if (f === 'registre') K.registreHtml(r); if (f === 'dessin') for (const m of (Array.isArray(r) ? r : [r]).filter(Boolean)) K.dessinSvg(m, {w: 300}); } catch (e) { E.push(`${quoi} : ${f}() se trompe : ${e.message}`); } }
    };
    dessine(ex, ctx, 'exemple'); const vide = K.contexte({}); essai({}, vide, 'tout vide'); dessine({}, vide, 'tout vide'); dessine(ex, vide, 'exemple sans fiche'); essai(ex, vide, 'exemple sans fiche');
    for (const f of F) if (f.k) { const v = {...ex, [f.k]: f.t === 'lignes' || f.t === 'cases' ? [] : f.t === 'case' ? false : ''}; essai(v, ctx, `sans « ${f.k} »`); dessine(v, ctx, `sans « ${f.k} »`);
        if (f.t === 'lignes') K.arr(f.cols).forEach(c => { const w = {...ex, [f.k]: K.arr(ex[f.k]).map(r => ({...r, [c.k]: c.t === 'case' ? false : ''}))}; essai(w, ctx, `sans « ${f.k}.${c.k} »`); dessine(w, ctx, `sans « ${f.k}.${c.k} »`); });
        if (['texte', 'long', 'date'].includes(f.t)) essai({...ex, [f.k]: 'zzz <b>&"'}, ctx, `« ${f.k} » illisible`); if (f.t === 'choix') f.choix.forEach(c => essai({...ex, [f.k]: String(c[0])}, ctx, `${f.k} = ${c[0]}`)); }
    for (const f of K.arr(def.reglages)) if (f.t === 'choix') f.choix.forEach(c => essai(ex, {...ctx, R: {...ctx.R, [f.k]: String(c[0])}}, `réglage ${f.k} = ${c[0]}`)); else if (f.t === 'case') essai(ex, {...ctx, R: {...ctx.R, [f.k]: !f.def}}, `réglage ${f.k} = ${!f.def}`); else if (['cases', 'lignes'].includes(f.t)) essai(ex, {...ctx, R: {...ctx.R, [f.k]: []}}, `réglage ${f.k} vide`);
    K.arr(def.enplus).forEach(p => dit(s(p.k) && s(p.i) && s(p.t) && typeof p.faire === 'function', `enplus « ${p.t || p.k} » : k, i, t, faire`));
    if (def.revue) dit(s(def.revue.t) && s(def.revue.aide), 'revue : t, aide');
    dit(!/'/.test(JSON.stringify([def.titre, def.aide, def.plus, def.moins, F.map(f => [f.l, f.aide, f.ph]), K.arr(def.reglages).map(f => [f.l, f.aide]), K.arr(def.sources).map(x => [x.t, x.art]), K.arr(def.deja).map(x => [x.t, x.p])])), 'un libellé avec une apostrophe droite : écris ’');
    return [...new Set(E)];
}

/** les dessins d'une lecture dans une page à photographier */
function pageSvg(def, v, ctx, dossier) {
    const m = (x => (Array.isArray(x) ? x : [x]).filter(Boolean))(def.dessin?.(K.valeurs(def, v, ctx), ctx)); if (!m.length) return '';
    const bloc = sombre => `<section class="${sombre ? 'sombre' : ''}">${m.map(x => [520, 300].map(w => `<div style="width:${w}px">${K.dessinSvg(x, {w})?.svg || ''}</div>`).join('')).join('')}${K.registreHtml(def.registre?.(K.valeurs(def, v, ctx), ctx))}</section>`;
    fs.mkdirSync(dossier, {recursive: true}); const p = path.join(dossier, `${def.cle}.html`);
    fs.writeFileSync(p, `<!doctype html><meta charset="utf-8"><style>:root{--ink:#111;--paper:#fff;--white:#fff;--blue:#1f4fff;--blue-soft:#e8edff;--line:2px solid #111;--line-color:#111;--muted:#666}body{margin:0;font:14px system-ui}section{padding:16px;background:var(--paper);color:var(--ink);display:flex;flex-wrap:wrap;gap:16px}.sombre{--ink:#f4f4f4;--paper:#111;--white:#1b1b1b;--blue:#6f8dff;--blue-soft:#1f2a55;--line:2px solid #f4f4f4;--line-color:#f4f4f4;--muted:#aaa}table{border-collapse:collapse}td,th{border:1px solid;padding:4px 8px}mark{background:var(--blue-soft);color:inherit}</style>${bloc(false)}${bloc(true)}`);
    return p;
}

/** la revue ou une question, sur la famille d'essai (serveur à soi, sans navigateur) */
async function serveur(quoi, nom, plus) {
    const R = require('./robot-maladroit.js'), B = await R.start({base: 'famille', browser: false});
    try {
        const q = quoi === 'revue' ? `apa_revue&cle=${nom}&r=${encodeURIComponent(JSON.stringify(plus || {}))}` : `apa_question&q=${nom}&p=${encodeURIComponent(JSON.stringify(plus || {}))}`;
        const r = await fetch(`${B.url}api.php?action=${q}`), t = await r.text(); try { return JSON.parse(t); } catch (_) { return {statut: r.status, reponse: t.slice(0, 1500), journal: fs.readFileSync(B.logFile, 'utf8').split('\n').filter(l => /Error|Warning|Fatal/i.test(l)).slice(-6)}; }
    } finally { await B.stop(); }
}

module.exports = {K, charger, verifier, pageSvg, TYPES};
if (require.main === module) (async () => {
    const A = process.argv.slice(2), opt = k => { const i = A.indexOf(`--${k}`); return i < 0 ? null : A[i + 1] && !A[i + 1].startsWith('--') ? A[i + 1] : ''; }, json = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (e) { console.error(`Ce n’est pas du JSON : ${s}`); process.exit(2); } };
    const err = charger(); err.forEach(e => console.log(`✗ fichier ${e}`)); const cle = A[0] && !A[0].startsWith('--') ? A[0] : '', L = cle ? [K.avoir(cle)] : K.toutes(); let mal = err.length;
    if (A.includes('--question')) { const i = A.indexOf('--question'); console.log(JSON.stringify(await serveur('question', A[i + 1], json(A[i + 2], {})), null, 1)); return; }
    if (!L[0]) { console.log(cle ? `Pas de lecture « ${cle} ». Il y a : ${K.toutes().map(d => d.cle).join(', ') || 'rien'}.` : 'Aucune lecture.'); process.exit(cle ? 1 : 0); }
    for (const def of L) {
        const m = verifier(def); mal += m.length; console.log(`${m.length ? '✗' : '✓'} ${def.n} ${def.cle} ${def.ico} ${def.titre}`); m.slice(0, 40).forEach(x => console.log(`   ✗ ${x}`));
        if (!cle) continue;
        const c = opt('ctx'), R = K.reglages(def, json(opt('r'), {})), ctx = c === 'vide' ? K.contexte({R}) : c && c !== 'famille' ? K.contexte({...json(c, {}), R}) : c === 'famille' ? K.contexte({...K.famille(), R}) : K.contexteExemple(def, {R}), v = opt('v') ? json(opt('v'), {}) : def.exemple();
        if (A.includes('--revue')) { const r = await serveur('revue', cle, R); console.log(JSON.stringify(r, null, 1).slice(0, 6000)); return; }
        const r = K.lancer(def, v, ctx); console.log(`\nValeurs : ${JSON.stringify(K.valeurs(def, v, ctx)).slice(0, 900)}`);
        for (const x of r.conclusions) { console.log(`  ${K.DEGRES[x.degre][0]} [${x.id}] ${x.titre}\n      ${x.phrase}${x.preuve ? `\n      ↳ ${x.preuve}` : ''}`); x.actions.forEach(a => console.log(`      → ${a.a} ${JSON.stringify(Object.fromEntries(Object.entries(a).filter(([k]) => !['a', 'i'].includes(k)))).slice(0, 220)}`)); }
        console.log(`  Phrase : ${r.phrase}${r.note ? `\n  Note : ${r.note}` : ''}${r.erreur ? `\n  ERREUR ${r.erreur}` : ''}`);
        const d = opt('svg'); if (d != null) console.log(`  Dessins : ${pageSvg(def, v, ctx, d || '.') || 'aucun'}`);
    }
    if (mal) process.exitCode = 1;
})().catch(e => { console.error(e.message || e); process.exit(1); });
