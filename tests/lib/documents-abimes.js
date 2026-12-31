/* Des documents inventés, abîmés au hasard (toujours le même hasard pour la même graine) : cases vides, colonnes en moins, titres mélangés, morceaux de page déplacés.
 * abimer(M, {combien, graine}) → [{quoi, e}] : ce qui a cassé dans le lecteur (M : assets/js/app-document-lu-core.js) ; un document n'y ferme jamais les autres. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), D = path.join(__dirname, '..', 'fixtures', 'document-lu');
const MOTS = ['', '—', '?', 'P4', 'Établi', 'Probable', '1843', 'vers 1843', '12 mars 1851', 'inconnu', 'Rose Grandval', 'Paul Delvaux', 'DELVAUX Paul', '3 F 12', '3 F 12, 3 F 13', '☐', 'à Montval', 'Naissance', 'Mariage', 'Mort', 'Enfants', 'Père', 'Degré', 'Preuve', 'Question', 'Ce qu’on sait', 'Nom', 'Prénom', 'Né', 'Cote', '«', '»', '(', ')', ';', '°', '†', '× 12 mai 1866 Rose', '1866 ×', 'Idem', '12', '0', 'P1 à P9', 'avec', 'et', 'Rose, Paul et Anne', '\u00a0', '•', '2ᵉ', 'M. Paul', 'd’', '-', '12.', '1.1', 'voir page 12'];
const copie = o => JSON.parse(JSON.stringify(o));
function exemples() { const w = {LCNDA_EXT: {}}; w.window = w; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', '..', 'assets', 'js', 'app-document-lu-exemple.js'), 'utf8'), w); return copie([2, 3, 'livre'].map(v => w.LCNDA_DOC_DEMO(v))); }

module.exports = function abimer(M, {combien = 300, graine = 1} = {}) {
    let g = graine, prec = null; const al = () => (g = (g * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, un = L => L[Math.floor(al() * L.length)], [e2, e3, el] = exemples(), out = [];
    const NOEUDS = [[require(path.join(D, 'atelier.js')).nodes, 'Rose Grandval'], [e2, 'Étienne Mazaud'], [e3, 'Étienne Mazaud'], [el, '']], PAGES = ['rose', 'livre', 'cousin', 'article'].map(n => JSON.parse(fs.readFileSync(path.join(D, n + '.json'), 'utf8')));
    const txt = s => { const z = al(); s = String(s || ''); return z < .3 ? un(MOTS) : z < .45 ? s.slice(0, Math.floor(al() * s.length)) : z < .6 ? s.slice(Math.floor(al() * s.length)) : z < .75 ? s + ' ' + un(MOTS) : z < .85 ? un(MOTS) + ' ' + s : z < .93 ? s.toUpperCase() : s + ' ' + s; };
    const noeuds = N => {
        N = copie(N); for (let k = 0, n = 1 + Math.floor(al() * 14); k < n; k++) {
            const i = Math.floor(al() * N.length), b = N[i], z = al(); if (!b) continue;
            if (b.rows && z < .8) { const r = un(b.rows), c = Math.floor(al() * r.length), y = al(); if (y < .5) r[c] = txt(typeof r[c] === 'string' ? r[c] : r[c]?.text); else if (y < .6) r.splice(c, 1); else if (y < .7) b.rows.splice(Math.floor(al() * b.rows.length), 1); else if (y < .8) b.rows.forEach(r => r.splice(c, 1)); else if (y < .9) b.rows.forEach(r => { [r[0], r[c]] = [r[c], r[0]]; }); else b.rows.push(...copie(b.rows.slice(0, 3))); if (!b.rows.length || !b.rows[0].length) N.splice(i, 1); }
            else if (z < .85) N.splice(i, 1); else if (z < .9) N.splice(i, 0, copie(un(N))); else if (b.text !== undefined) b.text = txt(b.text);
        } return N;
    };
    const pages = J => {
        J = copie(J); for (const p of J.pages) for (let k = 0, n = Math.floor(al() * 9); k < n; k++) { const i = Math.floor(al() * p.items.length), it = p.items[i], z = al(); if (!it) continue; if (z < .5) it.s = txt(it.s); else if (z < .7) p.items.splice(i, 1); else if (z < .8) it.x = al() * p.w; else if (z < .9) it.h *= .5 + al() * 2; else p.items.splice(i, 0, copie(un(p.items))); }
        if (al() < .3) J.signets = []; if (al() < .2) J.pages.splice(Math.floor(al() * J.pages.length), 1); return J;
    };
    for (let k = 0; k < combien; k++) {
        const s0 = g, essai = (quoi, f) => { try { return f(); } catch (e) { out.push({quoi: `${quoi}, graine ${s0}`, e}); return null; } }, seul = al() < .55, N = seul ? un(NOEUDS) : null, J = seul ? null : pages(un(PAGES));
        const m = essai('lecture', () => (seul ? M.fromNodes(noeuds(N[0])) : M.fromPdf(J.pages, {signets: J.signets}))); if (!m) continue; for (const z of m.soucis || []) out.push({quoi: `page ${z.k}, graine ${s0}`, e: null});
        const a = essai('titre', () => M.about(m)) || {}, qui = al() < .3 ? un([a.qui || '', '', 'Rose', 'Paul Delvaux', 'Anne']) : seul ? N[1] : a.qui || '', I = essai('tri', () => M.extract(m, {qui, phrases: al() < .8, grand: un([5, 20, 80]), noms: al() < .4 ? ['Delvaux', 'Mazaud'] : [], lieu: al() < .2, casse: e => out.push({quoi: `une règle, graine ${s0}`, e})})); if (!I) continue;
        essai('qui est qui', () => M.personnes({items: I, memes: I.memes, pas: I.pas, B: m.blocks, lui: qui, auteurs: M.signe(m), moi: [], proches: [{id: 3, first: 'Jeanne', last: 'Delvaux', name: 'Jeanne Delvaux', rel: 'child', year: 1851}], choix: {}, mis: {}}));
        for (const x of I) essai('proposition ' + x.s, () => { if (!x.key || !x.ou.length) throw new Error('sans clé ou sans place'); M.quiDe(x, qui, I.formes); for (const F of x.F) if (F.v) { M.vie(F.v); M.noces(F.v); M.metiers(F.v); M.dates(F.v); } if (x.s === 'releve' || x.s === 'tableau') M.lignes(m, x); });
        if (prec && al() < .3) essai('deux versions', () => M.compare(prec[1], I, {A: prec[0], B: m})); prec = [m, I];
    }
    return out;
};
