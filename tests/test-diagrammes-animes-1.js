'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📅 Diagrammes animés 1 à 10 (assets/js/heritage-diagram-anime-temps.js, lib/diagram_anime_temps.php ; maquette docs/design/diagrammes-animes.html)
 *     node tests/test-diagrammes-animes-1.js     (captures : SHOTS=dossier ; sans navigateur : NO_BROWSER=1 ; port : PORT_ANIME1=21061)
 *  1. Bac à sable : sans année demandée, le SVG des 12 sortes est identique à celui d'avant ; chaque image se calcule seule, à la même taille, sans NaN ;
 *     places stables (mots, points, rectangles, lieux, axes) ; valeurs exactes aux dates connues, « calculées » entre deux ; trop peu de données : dit avec
 *     le nombre ; vivants et confidentiels jamais comptés ; textes piégés ; le film continu ; le remplissage depuis la base.
 *  2. PHP (petite base : un vivant, une fiche, un lieu, un mariage et un décès confidentiels) : diagram_epoques ne compte ni ne nomme personne de caché, même avec vivants=1.
 *  3. Navigateur (sinon sauté) : l'éditeur, ▶, le curseur, 📅 Époque par époque, l'exemple et ↶, « Depuis l'app », 390 px, sombre, aucune erreur.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const { spawn, spawnSync } = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const J = x => JSON.parse(JSON.stringify(x));
const BAD = /Dessin impossible|NaN|undefined|Infinity/;
const FILES = ['heritage-diagrams-render.js', 'heritage-diagram-genea.js', 'heritage-diagram-chiffres.js', 'heritage-diagram-more.js', 'heritage-diagram-famille.js', 'heritage-diagram-perso.js', 'heritage-diagram-anime-construit.js'];
// l'horloge du bac à sable est arrêtée : le réseau fixe se pose « autant que le temps le permet » (runFor), donc autrement sur un ordinateur chargé
// i18n comme dans l'app : un nombre passé tel quel prend une espace (« 1 926 »), donc une année doit partir en texte
const I18N = { lang: 'fr', t: (s, v) => String(s ?? '').replace(/\{([a-z_][a-z0-9_]*)\}/gi, (m, k) => (!v || !(k in v) ? m : typeof v[k] === 'number' ? v[k].toLocaleString('fr-FR') : String(v[k] ?? ''))), plural: (n, a, b) => `${Number(n).toLocaleString('fr-FR')} ${Math.abs(n) < 2 ? a : b || a + 's'}` };
const box = (more, app = {}) => { const sb = { window: { LCNDA_I18N: I18N }, console, setTimeout, clearTimeout, performance: { now: () => 0 }, Intl, MutationObserver: class { observe() {} }, CSS: { escape: s => s }, fetch: () => new Promise(() => {}), document: { documentElement: {}, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({}) } };
    sb.window.LCNDA_APP = { state: { bootstrap: { startPersonId: 1 } }, ...app }; vm.createContext(sb); for (const f of [...FILES, ...more]) vm.runInContext(src('assets/js/' + f), sb, { filename: f }); return sb.window.LCNDA_EXT; };
const old = box([]), ext = box(['heritage-diagram-anime-temps.js']), R = ext.diagramRender, P = ext.diagramPerso, A = ext.animeTemps;
const KINDS = ['bump', 'radar', 'treemap', 'wordcloud', 'parliament', 'violin', 'histogram', 'boxplot', 'chord', 'network', 'monthrose', 'fasurvie'];
const plain = s => s.replace(/dgs\d+/g, '');
const sample = (k, E = ext) => ({ kind: k, ...J(E.diagramRender.KINDS[k].sample()) });
const demo = k => { const x = J(A.example(k)); return { kind: k, o: { title: x.title, epo: x.epo || {} }, rows: x.rows, ...(x.dated ? { dated: x.dated } : {}), ...(x.series ? { series: x.series } : {}) }; };
const at = (s, y, W) => plain(R.svg(P.timeInfo(s).at(y), W));
const size = v => (v.match(/viewBox="([^"]*)"/) || [])[1];
const cap = v => (v.match(/<g class="dga-cap"><text[^>]*>([^<]*)/) || [])[1];

async function sandbox() {
    await t('sans année demandée : le SVG de chaque sorte est identique à celui d’avant (exemple, vide, 390 et 900 px)', () => {
        KINDS.forEach(k => { assert.ok(R.KINDS[k].time, k); [900, 390].forEach(W => assert.equal(plain(R.svg(sample(k), W)), plain(old.diagramRender.svg(sample(k, old), W)), `${k} ${W}`));
            const d = demo(k); assert.equal(plain(R.svg(d)), plain(old.diagramRender.svg(J(d))), k + ' avec des années : le dessin fixe les ignore');
            assert.equal(plain(R.svg({ kind: k })), plain(old.diagramRender.svg({ kind: k })), k + ' vide'); });
    });
    await t('chaque sorte a son film : curseur, images à la même taille, titre et phrase, sans erreur (900 et 390 px)', () => {
        KINDS.forEach(k => { const s = demo(k), T = P.timeInfo(s); assert.ok(T && T.to > T.from && T.years.length > 2, k); [900, 390].forEach(W => { const sizes = new Set();
            for (let i = 0; i <= 12; i++) { const v = at(s, T.from + (T.to - T.from) * i / 12, W); assert.doesNotMatch(v, BAD, `${k} ${W} ${i}`); assert.ok(cap(v), k + ' : la phrase de l’image'); assert.doesNotMatch(v.replace(/<[^>]+>/g, '|'), /(?<!\d[\s\u00a0\u202f]?)1[\s\u00a0\u202f][6-9]\d\d(?!\d)/, k + ' : une année s’écrit sans espace'); sizes.add(size(v)); }
            assert.equal(sizes.size, 1, `${k} ${W} : ${[...sizes].join(' / ')}`); }); });
    });
    await t('une image se calcule seule : dans l’ordre, à l’envers ou dans un bac à sable neuf, le même dessin', () => {
        const other = box(['heritage-diagram-anime-temps.js']);
        KINDS.forEach(k => { const s = demo(k), T = P.timeInfo(s), ys = [.1, .37, .5, .83].map(f => T.from + (T.to - T.from) * f), a = ys.map(y => at(s, y)), b = [...ys].reverse().map(y => at(s, y)).reverse(); assert.deepEqual(a, b, k);
            assert.equal(plain(other.diagramRender.svg(other.diagramPerso.timeInfo(J(s)).at(ys[2]))), a[2], k + ' : bac à sable neuf'); assert.ok(new Set(a).size > 1, k + ' : ça bouge'); });
    });
    await t('le film continu (barre ▶, vidéo, envoi) : le même que celui de l’équipe des constructions', () => {
        KINDS.forEach(k => { const F = ext.animeConstruit.film(demo(k)); assert.ok(F && F.dur > 0 && F.hold > 0, k); assert.equal(F.secOf(F.yearAt(F.dur / 2)).toFixed(3), (F.dur / 2).toFixed(3)); const r = F.rec(1); assert.ok(r.years.length >= 24 && r.per >= 60); assert.doesNotMatch(F.svg(F.yearAt(F.dur / 3)), BAD, k); assert.match(F.label(F.from + 1), /^\d{4}$/); });
        assert.equal(ext.animeConstruit.film(sample('radar')), null, 'sans dates : pas de film'); assert.equal(ext.animeConstruit.film({ kind: 'columns' }), null);
        // la barre ▶ prend ce film-là (own) : sans lui, elle avancerait par pas et la vidéo ne serait pas relue sans les vivants
        KINDS.forEach(k => assert.equal(ext.animeConstruit.own(demo(k)), true, k)); ['radar', 'treemap', 'histogram', 'network', 'parliament'].forEach(k => assert.equal(ext.animeConstruit.own(sample(k)), false, k)); assert.equal(ext.animeConstruit.own({ kind: 'columns' }), false);
    });
    await t('« De / À » bornent la lecture', () => { const s = demo('treemap'); s.o.time = { from: 1750, to: 1850 }; const T = P.timeInfo(s); assert.deepEqual([T.from, T.to], [1750, 1850]); assert.deepEqual(J(T.full), [1700, 1900]); });
    await t('époques reconnues : 1850s, 1850–1860, XIXe s., 19th c., 19. Jh., XVIII w. ; les autres noms, non', () => {
        const p = s => J(A.period(s)); assert.equal(p('1850s').t, 1850); assert.equal(p('1850–1860').t, 1855); assert.equal(p('de 1850 à 1860').t, 1855); assert.deepEqual([p('XIXe s.').a, p('XIXe s.').b, p('19th c.').t, p('19. Jh.').t, p('XVIII w.').t], [1801, 1900, 1850, 1850, 1750]);
        ['Hommes', 'Paternelle', '', 'Louis', 'Marie', 'Vitré', 'Classe'].forEach(s => assert.equal(A.period(s), null, s)); assert.equal(A.periods(['1850s', '1850s']), null);
    });
    await t('1. classement : à la fin, les mêmes lignes que le dessin fixe ; au milieu, elles s’arrêtent à l’année et le nom suit au bout', () => {
        const s = demo('bump'), T = P.timeInfo(s), d = v => [...v.matchAll(/<path[^>]* d="(M[^"]*)" fill="none"/g)].map(m => m[1]); assert.deepEqual(d(at(s, T.to)), d(plain(R.svg(s))));
        const v = at(s, 1865), heads = [...v.matchAll(/class="dga-head"[^>]*><circle cx="([\d.]+)"/g)].map(m => +m[1]); assert.equal(heads.length, 5); assert.equal(new Set(heads.map(x => x.toFixed(0))).size, 1, 'tous à la même année'); assert.ok(d(v).every((p, i) => p.length < d(at(s, T.to))[i].length)); assert.match(v, /Entre 1860s et 1870s : valeurs calculées/);
        // des colonnes de 25 ans, mal rangées : dit pourquoi
        assert.match(A.prep({ kind: 'bump', o: {}, series: [{ name: '1900' }, { name: '1850' }], rows: [{ label: 'a', s0: 1, s1: 2 }, { label: 'b', s0: 2, s1: 1 }] }).why, /dans l’ordre/);
    });
    await t('2. radar : échelle fixe, valeurs exactes aux dates connues, calculées entre deux (et c’est écrit)', () => {
        const s = demo('radar'), rings = v => [...v.matchAll(/<polygon points="([^"]*)" fill="none" stroke="currentColor"/g)].map(m => m[1]).join(';'); assert.equal(rings(at(s, 1700)), rings(at(s, 1873)));
        assert.match(at(s, 1725), /valeurs calculées/); assert.match(at(s, 1725), /calculées, pas relevées/); assert.doesNotMatch(cap(at(s, 1750)), /calculées/); const f = v => v.match(/fill-opacity="\.22"/g).length; assert.equal(f(at(s, 1700)), 1); assert.ok(at(s, 1800).includes('stroke-dasharray="4 3"'), 'la trace des époques passées');
        s.o.epo = { ghost: false }; assert.ok(!at(s, 1800).includes('stroke-dasharray="4 3"'));
        // des séries nommées par siècle suffisent
        const c = { kind: 'radar', o: {}, series: [{ name: 'XVIIIe s.' }, { name: 'XIXe s.' }], rows: ['a', 'b', 'c'].map((label, i) => ({ label, s0: i + 1, s1: 6 - i })) }; assert.deepEqual([P.timeInfo(c).from, P.timeInfo(c).to], [1750, 1850]);
        // ▦ petits multiples : un petit radar par série, chacun la sienne ; des époques en séries : un seul radar qui change
        const f3 = { kind: 'radar', o: { facet: 'series' }, series: [{ name: 'Hommes' }, { name: 'Femmes' }], rows: ['a', 'b', 'c'].map((label, i) => ({ label, s0: 3 + i, s1: 9 - i })), dated: [1700, 1800, 1900].flatMap((year, q) => ['a', 'b', 'c'].flatMap((label, i) => [{ year, label, serie: 'Hommes', value: 1 + i + q * 4 }, { year, label, serie: 'Femmes', value: 9 - i }])) }, pv = at(f3, 1850), pan = pv.split('class="dgp-facet"').slice(1); assert.doesNotMatch(pv, BAD); assert.equal(pan.length, 2); const poly = x => [...x.matchAll(/<polygon points="([^"]*)" fill="[^"]*" fill-opacity="\.22"/g)].map(m => m[1]); pan.forEach(x => assert.equal(poly(x).length, 1)); assert.notEqual(poly(pan[0])[0], poly(pan[1])[0]); assert.notEqual(poly(pan[0])[0], poly(at(f3, 1700).split('class="dgp-facet"')[1])[0], 'chaque petit radar bouge'); assert.equal(size(at(f3, 1700)), size(at(f3, 1900)));
        c.o.facet = 'series'; assert.doesNotMatch(at(c, 1800), /dgp-facet/); assert.match(plain(R.svg(c)), /dgp-facet/, 'le dessin fixe garde ses petits multiples'); delete c.o.facet;
        // l'ancienne lecture des lignes « 1700 », « 1710 »… reste
        const y = { kind: 'radar', o: {}, series: [{ name: 'a' }], rows: [1700, 1710, 1720, 1730].map((label, i) => ({ label: String(label), s0: i + 1 })) }; assert.deepEqual(J(P.timeInfo(y).years), J(old.diagramPerso.timeInfo(y).years));
    });
    await t('3. rectangles : l’ordre des rangées ne change jamais, les surfaces suivent les valeurs', () => {
        const s = demo('treemap'), rects = v => [...v.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" fill="[^"]*"><title>([^:]*) : ([\d,]+) %/g)].map(m => ({ x: +m[1], y: +m[2], a: (+m[3] + 2) * (+m[4] + 2), n: m[5], p: +m[6].replace(',', '.') }));
        const all = [1700, 1760, 1800, 1850, 1900].map(y => rects(at(s, y))); all.forEach(l => { const S = l.reduce((a, r) => a + r.a, 0); l.forEach(r => assert.ok(Math.abs(r.a / S * 100 - r.p) < .4, `${r.n} ${r.a / S * 100} ${r.p}`)); });
        assert.equal(all[0].find(r => r.n === 'Laboureur').p, 43.8); assert.deepEqual(all[2].map(r => r.n), all[4].map(r => r.n), 'même ordre'); assert.ok(!all[0].some(r => r.n === 'Ouvrier'), 'absent en 1700');
    });
    await t('4. mots : chacun garde son centre ; sa taille suit ; absent, il s’efface', () => {
        const s = demo('wordcloud'), W = v => new Map([...v.matchAll(/translate\(([\d.-]+) ([\d.-]+)\) scale\(([\d.]+)\)"><title>([^:]*) :/g)].map(m => [m[4], { p: m[1] + ' ' + m[2], k: +m[3] }])); const a = W(at(s, 1700)), b = W(at(s, 1875)); a.forEach((x, w) => { if (b.has(w)) assert.equal(x.p, b.get(w).p, w); });
        assert.equal(a.get('Jean').k, 1); assert.ok(b.get('Jean').k < .8); assert.ok(!a.has('Eugène') && b.has('Eugène')); assert.ok(!W(at(s, 1900)).has('Perrine'));
    });
    await t('5. assemblée : sièges exacts à chaque élection, immobiles entre deux, puis un par un ; l’élection affichée est la bonne', () => {
        const s = demo('parliament'), C = v => { const o = {}; [...v.matchAll(/<circle [^>]*fill="([^"]*)"/g)].forEach(m => { o[m[1]] = (o[m[1]] || 0) + 1; }); return o; }, pos = v => [...v.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)"/g)].map(m => m[1] + ' ' + m[2]).join();
        assert.deepEqual(C(at(s, 1884)), { '#1f4e9c': 14, '#e0a500': 6, '#d2691e': 3 }); assert.deepEqual(C(at(s, 1892)), { '#1f4e9c': 9, '#e0a500': 7, '#d2691e': 6, '#c22f3d': 1 }); assert.deepEqual(C(at(s, 1885.5)), C(at(s, 1884)));
        assert.equal(pos(at(s, 1884)), pos(at(s, 1900)), 'mêmes places'); const m = C(at(s, 1887.6)); assert.equal(Object.values(m).reduce((a, b) => a + b), 23); assert.match(cap(at(s, 1887.6)), /1888 : les sièges changent/); assert.match(cap(at(s, 1886)), /1884 : 23 sièges/);
        s.dated.push({ year: 1904, name: 'Radicaux', seats: '27' }); assert.match(at(s, 1904), /27 sièges/); assert.match(A.prep(s).E.length + '', /6/); assert.match(at(s, 1904), /nombre de sièges change/);
        assert.match(A.prep(sample('parliament')).why, /années trouvées : 0/);
    });
    await t('6. répartitions : de vrais nombres dans la fenêtre, axes fixes, la bosse glisse', () => {
        for (const k of ['violin', 'histogram', 'boxplot']) { const s = demo(k), n = s.rows.filter(r => +r.year >= 1775 && +r.year < 1825).length; assert.equal(cap(at(s, 1800)), `Entre 1775 et 1824 : ${n} données`, k);
            const axis = v => [...v.matchAll(/<line x1="[^"]*" (?:y1|x2)="[^"]*"[^>]*stroke-opacity="\.1[^>]*>/g)].map(m => m[0]).join(); assert.equal(axis(at(s, 1720)), axis(at(s, 1880)), k + ' : axe fixe'); }
        const med = y => +at(demo('boxplot'), y).match(/font-weight="600"[^>]*>([\d,]+)<\/text>/)[1].replace(',', '.'); assert.ok(med(1880) > med(1720) + 5, `${med(1720)} → ${med(1880)}`);
        const c = sample('violin'), T = P.timeInfo(c); assert.equal(A.prep(c).mode, 'mid'); const v = at(c, T.from + 20); assert.match(v, /valeurs calculées/); assert.ok(v.includes('>calculé<')); assert.doesNotMatch(v, /n = /);
        const g = demo('violin'); g.rows.forEach((r, i) => { r.group = i % 2 ? 'Hommes' : 'Femmes'; }); const w = at(g, 1800); assert.ok(w.includes('>Hommes<') && w.includes('>Femmes<'), 'un violon par sexe'); g.rows = g.rows.filter(r => r.group === 'Femmes' || +r.year < 1780); assert.doesNotMatch(at(g, 1880), BAD); assert.match(at(g, 1880), /<g opacity="0">/, 'un groupe vide garde sa place, caché');
        const e = demo('histogram'); e.o.epo = { mode: 'cum' }; assert.equal(cap(at(e, A.prep(e).to)), 'De 1700 à 1899 : 320 données');
    });
    await t('7. accord : huit lieux au plus, chacun garde sa place, les rubans s’épaississent', () => {
        const s = demo('chord'), arcs = v => [...v.matchAll(/<path d="([^"]*)" fill="[^"]*" fill-opacity="[^"]*" data-dmo-arc/g)].map(m => m[1]).join(); assert.equal(arcs(at(s, 1700)), arcs(at(s, 1880))); const rib = v => (v.match(/data-dmo-ribbon/g) || []).length; assert.equal(rib(at(s, 1700)), 5); assert.equal(rib(at(s, 1900)), 8); assert.ok(at(s, 1700).includes('Valombre ↔ Le Bourg : 4 mariages') || at(s, 1700).includes('Le Bourg ↔ Valombre : 4 mariages'));
        const many = { kind: 'chord', o: { top: 30 }, rows: [], dated: Array.from({ length: 60 }, (_, i) => ({ year: 1700 + i, from: 'V' + (i % 20), to: 'V' + ((i * 7 + 1) % 20), value: 1 })) }; const v = at(many, 1720); assert.equal((v.match(/data-dmo-arc/g) || []).length, 9, 'huit et « Autres »');
    });
    await t('8. réseau : les points ne sautent pas, un lien naît à sa date, un lien sans date reste pâle et compté', () => {
        const s = demo('network'); s.rows.push({ a: 'Jean MAZAUD', b: 'Zoé LACOMBE', kind: 'voisin', year: '' }); const pos = v => new Map([...v.matchAll(/<g data-n="(\d+)"[^>]*transform="translate\(([^)]*)\)/g)].map(m => [m[1], m[2]])), a = pos(at(s, 1800)), b = pos(at(s, 1841)); assert.ok(a.size < b.size); a.forEach((p, i) => assert.equal(p, b.get(i)));
        const L = v => (v.match(/<line data-e=/g) || []).length; assert.equal(L(at(s, 1791)), 5, 'quatre datés, un sans date'); assert.match(cap(at(s, 1791)), /1791 — liens : 4/); assert.equal(L(at(s, 1841)), 15); assert.match(at(s, 1841), /liens sans date : 1/); assert.ok(!at(s, 1800).includes('data-gn-net'), 'les points ne se tirent pas pendant le film');
        const big = { kind: 'network', o: {}, rows: Array.from({ length: 500 }, (_, i) => ({ a: 'P' + i, b: 'Q' + i, year: 1700 + i % 200 })) }, bd = A.prep(big); assert.equal(bd.L.length, 400); assert.ok(bd.notes.some(n => /Liens en trop pour ce dessin.* : 100$/.test(n)), 'ce qui ne tient pas est dit');
        assert.deepEqual(J(A.fill(sample('network'), 'links', { rows: [{ a: 'Personne sans nom', b: 'Personne sans nom (1850)', kind: 'voisin', year: 1880, pa: 4, pb: 5 }] }, 'Voisins').rows[0]), { a: 'Personne sans nom', b: 'Personne sans nom (1850)', kind: 'voisin', weight: '', year: '1880', pa: 4, pb: 5 });
        const cutTo = A.fill(sample('network'), 'links', { rows: [{ a: 'A', b: 'B', kind: 'témoin', year: 1800, pa: 1, pb: 2 }, { a: 'C', b: 'B', kind: 'témoin', year: 1850, pa: 3, pb: 2 }], limited: 1200, of: 5000 }, 'Témoins'); assert.match(cutTo.o.source, /1.200 liens gardés sur 5.000 : à chaque époque/);
    });
    await t('9. rose des mois : même échelle toute la période ; mois en lettres, abrégés ou en chiffres', () => {
        const s = demo('monthrose'), r = v => [...v.matchAll(/<circle [^>]*fill="none" stroke="currentColor"/g)].map(m => m[0]).join(); assert.equal(r(at(s, 1700)), r(at(s, 1900))); s.dated.forEach((x, i) => { x.month = ['1', 'févr.', 'Mars', '4', 'mai', 'juin', '07', 'août', 'sept', 'oct.', '11', 'décembre'][i % 12]; }); assert.equal(A.prep(s).n, 60); assert.doesNotMatch(at(s, 1760), BAD);
    });
    await t('10. survie : une courbe qui se soulève, la trace grise des époques passées, les vivants laissés de côté', () => {
        const s = demo('fasurvie'), d = v => v.match(/<path d="([^"]*)"[^>]*data-dfa-curve/)[1]; assert.notEqual(d(at(s, 1720)), d(at(s, 1880))); assert.ok((at(s, 1880).match(/stroke="#8a8a8a"/g) || []).length >= 3); s.rows.push({ group: 'x', age: '40', dead: '0', year: '1880' }); assert.match(at(s, 1870), /encore en vie ne sont pas comptées/);
        assert.equal(A.prep(sample('fasurvie')).mode, 'mid', 'les siècles de l’exemple suffisent');
    });
    await t('🎨 un morceau refait (couleur) garde sa retouche dans tout le film ; une image calculée garde le nom, pas ses chiffres', () => {
        const e = box(['heritage-diagram-anime-temps.js', 'app-refaire-core.js']), G = e.diagramRender, C = '#12ab34', one = { bump: 'a:jean', radar: 'a:metiers', treemap: 'a:laboureur', wordcloud: 'a:marie', parliament: 'a:conservateurs', violin: 'a:hommes-et-femmes', histogram: 'a:0-a-9', boxplot: 'a:hommes-et-femmes', chord: 'a:valombre-le-bourg', network: 'a:jean-mazaud-pierre-lacombe', monthrose: 'a:janvier-mariages', fasurvie: 'a:hommes-et-femmes' };
        KINDS.forEach(k => { const s = demo(k), raw = G.marked(() => G.svg(s, 900)).raw; assert.ok(e.refaireCore.pieces(raw).some(x => x.key === one[k]), `${k} : ${one[k]}`); s.o.rd = { v: 1, W: 900, m: { [one[k]]: { c: C } } }; assert.ok(G.svg(s, 900).includes(C), k + ' : le dessin fixe'); const T = e.diagramPerso.timeInfo(s); [.12, .33, .5, .71, .93].forEach(f => { const v = G.svg(T.at(T.from + (T.to - T.from) * f), 900); assert.ok(v.includes(C), `${k} à ${f}`); assert.doesNotMatch(v, BAD); }); });
        // une seule série, un seul groupe : le nom et la couleur du dessin fixe, dans le film aussi
        const r = demo('radar'); r.series = [{ name: 'Métiers', color: '#aa1122' }]; assert.match(at(r, 1810), /#aa1122[^>]*><title>Métiers</); assert.match(at(r, 1810), /<title>17\d\d</, 'les traces grises disent leur année'); const f = demo('fasurvie'); f.cats = [{ value: 'Hommes et femmes', color: '#aa1122' }]; assert.match(at(f, 1810), /#aa1122/);
        const p = demo('parliament'), E = [...new Set(p.dated.map(x => +x.year))].sort((x, y) => x - y), seats = v => [...v.matchAll(/<title>([^<]*)<\/title><\/(?:circle|rect)>/g)].map(x => x[1]); let mid = 0; for (let y = E[0]; y <= E.at(-1); y += .05) { const v = at(p, y); if (/les sièges changent/.test(cap(v))) { mid++; assert.ok(seats(v).length > 5 && seats(v).every(x => x && !/\d/.test(x)), seats(v).slice(0, 3).join()); } } assert.ok(mid > 0);
    });
    await t('trop peu de données, pas de dates : dit simplement, avec le nombre', () => {
        assert.match(A.prep(sample('treemap')).why, /avec une année : 0/); assert.match(A.prep(sample('histogram')).why, /avec une année : 0/); assert.equal(P.timeInfo(sample('histogram')), null);
        const s = demo('violin'); s.rows = s.rows.slice(0, 12); s.o.epo = { win: 10, min: 30 }; assert.match(A.prep(s).why, /Trop peu de données par époque : \d+ au plus pour 10 ans, il en faut 30/);
        const h = demo('histogram'); h.rows = h.rows.filter(r => +r.year < 1740 || +r.year > 1840); const v = at(h, 1790); assert.match(cap(v), /: 0 données \(trop peu pour conclure\)/); assert.doesNotMatch(v, BAD);
    });
    await t('vivants et confidentiels (priv) : ni comptés ni nommés dans aucune image', async () => {
        const s = demo('violin'); const n = cap(at(s, 1800)); s.rows.push(...Array.from({ length: 50 }, () => ({ group: 'Hommes et femmes', value: '30', year: 1800, priv: '1' }))); assert.equal(cap(at(s, 1800)), n);
        // une fiche devenue confidentielle après le remplissage : relue avant chaque vidéo ou envoi
        const PRIV = [9], E2 = box(['heritage-diagram-anime-temps.js'], { api: async (a, q) => { assert.equal(a, 'diagram_lot17'); assert.equal(q.share, '1'); return { living: [7], private: PRIV }; } }), late = await E2.animeConstruit.hide({ kind: 'network', o: {}, rows: [{ a: 'A', b: 'B', year: 1800, pa: 1, pb: 7 }, { a: 'C', b: 'D', year: 1801, pa: 2, pb: 3 }, { a: 'E', b: 'F', year: 1802, pa: 9, pb: 3 }] }); assert.deepEqual(late.rows.map(r => r.a), ['C']);
        const ages = { kind: 'histogram', o: {}, rows: [{ value: '50', year: '1800', pid: 7 }, { value: '60', year: '1810', pid: 1, pa: 9 }, { value: '70', year: '1820', pid: 2 }] }; assert.deepEqual((await E2.animeConstruit.hide(ages)).rows.map(r => r.value), ['70']); PRIV.push(2); assert.equal((await E2.animeConstruit.hide(ages)).rows.length, 0, 'relu à chaque sortie, pas une fois pour toutes');
        const g = demo('network'); g.rows.push({ a: 'Secret NOMCACHE', b: 'Jean MAZAUD', year: 1800, priv: '1' }); assert.doesNotMatch(at(g, 1841), /NOMCACHE/); const w = demo('wordcloud'); w.dated.push({ year: 1800, word: 'Cache', value: 99, priv: '1' }); assert.doesNotMatch(at(w, 1800), /Cache/);
    });
    await t('textes et couleurs piégés : échappés dans chaque image', () => {
        const TRAP = '<img src=x onerror="window.__xss=1">\'"&'; KINDS.forEach(k => { const s = J(demo(k)); [s.rows, s.dated, s.series].forEach(l => (l || []).forEach((r, i) => Object.keys(r).forEach(c => { if (['label', 'word', 'name', 'group', 'a', 'from', 'serie', 'kind'].includes(c) && !(k === 'bump' && l === s.series)) r[c] = TRAP + (c === 'group' ? '' : r[c]); if (c === 'color') r[c] = 'red" onload="x'; }))); const T = P.timeInfo(s); if (!T) return; [T.from, (T.from + T.to) / 2, T.to].forEach(y => { const v = at(s, y); assert.doesNotMatch(v, /<img|onerror="|onload="/, k); assert.doesNotMatch(v, BAD, k); }); });
    });
    await t('données absurdes : jamais d’erreur', () => {
        KINDS.forEach(k => [{ kind: k, rows: [null, 'x', 4, {}], dated: [null, {}, { year: 'abc' }], series: null, o: null }, { kind: k, o: { epo: { mode: 'zz', win: -5, min: 'x' } }, dated: 'x', rows: [{ year: 1700, value: 1, age: 1, dead: 1, a: 'a', b: 'b' }, { year: 1800, value: 1e300, age: 2, dead: 1, a: 'a', b: 'c' }] }].forEach(s => { const T = P.timeInfo(s); if (T) assert.doesNotMatch(at(s, (T.from + T.to) / 2), /Dessin impossible|NaN/, k); assert.doesNotMatch(R.svg(s), /Dessin impossible/, k); }));
    });
    await t('ta note reste, les nôtres s’ajoutent ; la source reste en bas', () => { const s = demo('radar'); s.o.tx = { note: { text: 'Ma note à moi' } }; s.o.source = 'Registres'; const v = at(s, 1725); assert.ok(v.includes('Ma note à moi') && v.includes('pas relevées') && v.includes('Registres')); });
    await t('6 000 personnes : une image en moins de 200 ms, le réseau de 300 liens posé une fois', () => {
        const s = { kind: 'histogram', o: { epo: { mode: 'win' } }, rows: Array.from({ length: 6000 }, (_, i) => ({ label: '', value: i * 7 % 95, year: 1600 + i % 320 })) }, T = P.timeInfo(s); T.at(1700); const t0 = Date.now(); for (let i = 0; i < 10; i++) R.svg(T.at(1700 + i)); assert.ok((Date.now() - t0) / 10 < 200, `${(Date.now() - t0) / 10} ms`);
        const g = { kind: 'network', o: {}, rows: Array.from({ length: 300 }, (_, i) => ({ a: 'P' + i % 90, b: 'P' + (i * 17 + 5) % 90, year: 1700 + i })) }, G = P.timeInfo(g); R.svg(G.at(1750)); const t1 = Date.now(); for (let i = 0; i < 5; i++) R.svg(G.at(1800 + i)); assert.ok((Date.now() - t1) / 5 < 200);
    });
    await t('depuis la base : chaque sorte se remplit et s’anime, la source dit que les vivants manquent', () => {
        const yr = Array.from({ length: 200 }, (_, i) => 1700 + i), lab = yr.map((year, i) => ({ year, label: ['Jean', 'Marie', 'Louis', 'Rose', 'Autres'][i % 5], value: 2 })), R1 = {
            occupations: lab, firstnames: lab, birthplaces: lab, ages_death: yr.map((year, i) => ({ year, value: i % 90, group: i % 2 ? 'Hommes' : 'Femmes' })), lives: yr.map((year, i) => ({ year, age: i % 90, group: 'Hommes' })), villages: yr.map((year, i) => ({ year, from: 'A' + i % 5, to: 'B' + i % 3, value: 1 })),
            links: yr.map((year, i) => ({ year: i ? year : '', a: 'Jean MAZAUD ' + i % 20, b: 'Rose DURAND ' + i % 13, kind: 'témoin' })), Mariages: yr.map((year, i) => ({ year, month: i % 12 + 1, value: 1, serie: i % 3 ? 'Mariages' : 'Décès' })) };
        Object.entries({ radar: 'occupations', treemap: 'birthplaces', wordcloud: 'firstnames', bump: 'firstnames', violin: 'ages_death', histogram: 'ages_death', boxplot: 'ages_death', chord: 'villages', network: 'links', monthrose: 'Mariages', fasurvie: 'lives' }).forEach(([k, w]) => { const s = A.fill(sample(k), w, { rows: J(R1[w]), capped: 1926 }, 'Titre'); const D = A.prep(s); assert.equal(D.why, undefined, k + ' ' + D.why); assert.doesNotMatch(at(s, (D.from + D.to) / 2), BAD, k); assert.doesNotMatch(R.svg(s), BAD, k); assert.match(s.o.source, /sans les personnes vivantes.* ; naissances jusqu’en 1926$/); });
        // le radar des mois : douze axes, trois séries ; les métiers sans date sont placés 30 ans après la naissance, et c'est écrit
        const mo = A.fill(sample('radar'), 'months', { rows: yr.map((year, i) => ({ year, month: i % 12 + 1, value: 1, serie: ['Naissances', 'Mariages', 'Décès'][i % 3] })) }, 'Mois'); assert.equal(A.prep(mo).keys.length, 12); assert.deepEqual(J(A.prep(mo).series), ['Naissances', 'Mariages', 'Décès']); assert.equal(mo.rows[0].label, 'janvier'); assert.doesNotMatch(at(mo, 1800), BAD); assert.match(A.fill(sample('radar'), 'occupations', { rows: J(lab), estimated: 12 }, 'Métiers').o.source, /métiers sans date, comptés 30 ans après la naissance : 12/); assert.match(A.fill(sample('network'), 'links', { rows: J(R1.links), limited: 1200 }, 'Liens').o.source, /liste coupée à 1.200 lignes/);
        const v = A.fill(sample('violin'), 'ages_death', { rows: J(R1.ages_death) }, 'T'); assert.match(cap(at(v, 1800)), /^Personnes nées entre 1775 et 1824 : 50$/);
    });
    await t('⚙️ Personnaliser → 📅 : réglages en clair, avantage et inconvénient ; rien en ligne, aucun on…=', () => {
        KINDS.forEach(k => { const h = A.html(demo(k)); assert.match(h, /data-epo-ok/, k); assert.doesNotMatch(h, / on\w+=|style=/); assert.doesNotMatch(h, /undefined|NaN/); assert.match(A.html({ kind: k, o: {}, rows: [] }), /data-epo-stop[\s\S]*data-epo-ex/, k); }); assert.match(A.html(demo('violin')), /✓ .* · ✗ /);
        const f = src('assets/js/heritage-diagram-anime-temps.js'); assert.doesNotMatch(f, /https?:\/\/|\beval\(|\bconfirm\(|\bprompt\(|\balert\(|fiche n°|➕/); assert.doesNotMatch(f, /Personne #/);
    });
    await t('branché : index.php (après les sortes), la route, les tableaux « Année », les traductions et la FAQ', () => {
        const i = src('index.php'); assert.ok(i.indexOf('heritage-diagram-anime-temps.js?v=') > i.indexOf('heritage-diagram-perso.js?v=')); assert.match(src('api.php'), /'diagram_epoques' =>/); assert.ok(R.KINDS.radar.grids.some(g => g.key === 'dated')); assert.ok(R.KINDS.violin.grids[0].cols.some(c => c.k === 'year')); assert.ok(!R.KINDS.arcs.grids[0].cols.some(c => c.k === 'year'), 'les arcs ne changent pas');
        const tsv = src('assets/i18n/src/anime-temps.tsv'); for (const l of tsv.trim().split('\n')) assert.equal(l.split('¦').length, 8, l.slice(0, 60)); const f = src('assets/js/heritage-diagram-anime-temps.js'), keys = new Set(tsv.split('\n').map(l => l.split(' ¦ ')[0].trim())), miss = [...f.matchAll(/i18n\('((?:[^'\\]|\\.)*)'/g)].map(m => m[1]).filter(s => !keys.has(s)); const other = spawnSync('grep', ['-rhoF', '-f', '-', path.join(appRoot, 'assets/i18n/src')], { input: miss.map(s => s + ' ¦').join('\n') || '\u0001', encoding: 'utf8' }).stdout; assert.deepEqual(miss.filter(s => !other.includes(s + ' ¦')), []);
        // la FAQ : deux questions communes, une par diagramme, dans les 7 langues, aux vrais noms des boutons et des onglets
        const faq = src('assets/js/heritage-more.js'), Q = ['classement qui évolue (prénoms, noms, métiers)', 'un radar se déformer', 'carte proportionnelle animée', 'd’un nuage de mots selon l’époque', 'sièges d’une assemblée', 'l’âge au décès ou au mariage qui change', 'mariages entre villages changer', 'l’animation du réseau de relations', 'mois des naissances, des mariages ou des décès changer', 'le recul de la mort des enfants']; for (const q of Q) assert.equal((faq.match(new RegExp(`\\['[^']*${q.replace(/[()]/g, '\\$&')}[^']*', '`, 'g')) || []).length, 1, q);
        const hint = 'Ou, dans « 📊 Partir des données », ouvre « Ou ma base époque par époque, pour l’animer ».'; assert.ok(src('assets/js/heritage-diagram-anime-temps.js').includes(hint)); assert.ok(src('assets/js/heritage-diagrams.js').includes("one('app', i18n('📊 Partir des données')") && src('assets/js/heritage-diagrams.js').includes('data-dg-tab="${id}"'), 'l’onglet porte bien ce nom');
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const rows = src(`assets/i18n/faq/src/${l}/anime-temps.tsv`).trim().split('\n').map(x => x.split('\t')); assert.equal(rows.length, 12, l); const built = JSON.parse(src(`assets/i18n/${l}.json`)), D = built.strings || built.t || built, tab = D['📊 Partir des données'], block = D['Ou ma base époque par époque, pour l’animer']; assert.ok(tab && block); assert.ok(D[hint]?.includes(tab) && D[hint].includes(block), l + ' : la phrase du panneau dit le vrai nom de l’onglet et du bloc'); assert.ok(rows.filter(r => r[2].includes(tab)).length >= 8 && rows.filter(r => r[2].includes(block)).length >= 8, l + ' : le nom de l’onglet et du bloc'); rows.forEach(r => { assert.equal(r.length, 3); assert.doesNotMatch(r.join(), /[«»]/); }); }
    });
}

/* ═════ 2 et 3. La base, puis le navigateur ═════ */
async function serverPart() {
    let php = null, phpArgs = []; try { const Q = require('../electron/php-server'); php = Q.findPhp([Q.devBundledPhp()]); phpArgs = Q.phpRuntimeArgs(php); } catch (_) {}
    if (!php) { console.log('— PHP absent : base et navigateur sautés'); return; }
    const port = Number(process.env.PORT_ANIME1) || 21061, base = `http://127.0.0.1:${port}/`;
    await new Promise((res, rej) => { const s = net.createServer(); s.once('error', rej); s.listen(port, '127.0.0.1', () => s.close(res)); }).catch(() => { throw new Error(`le port ${port} est pris (PORT_ANIME1=…)`); });
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-anime1-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    // 200 couples de 1700 à 1899 ; un couple vivant (Zéphirin VIVANTNOM, né en 1990 à Vivantville) et une fiche confidentielle (Ursule SECRETNOM, née en 1800 à Secretville)
    const seed = spawnSync(php, [...phpArgs, '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pl = []; foreach (['Valombre', 'Le Bourg', 'La Forge', 'Vivantville', 'Secretville', 'Cacheville'] as $n) { $pdo->prepare('INSERT INTO places(name) VALUES(?)')->execute([$n]); $pl[] = (int) $pdo->lastInsertId(); }
$ins = $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status,is_private,occupation) VALUES(?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,sort_date,year,place_id,cause) VALUES(?,?,?,?,?,?,?,?,?)');
$fam = $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)'); $wit = $pdo->prepare('INSERT INTO event_witnesses(event_id,person_id,note) VALUES(?,?,?)');
$S = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE']; $H = ['Jean', 'Pierre', 'Louis']; $F = ['Marie', 'Anne', 'Rose']; $O = ['Laboureur', 'Tisserand', 'Meunier'];
$one = function ($fn, $ln, $g, $by, $age, $place, $live, $priv, $occ) use ($ins, $ev, $pdo, $t, $pl) { $ins->execute([$fn, $ln, $g, $live ? 'living' : 'deceased', $priv, $occ]); $id = (int) $pdo->lastInsertId(); $d = sprintf('%d-%02d-10', $by, 1 + $by % 12);
  $ev->execute(['person', $id, null, $t('BIRT'), $d, $d, $by, $pl[$place], null]); if (!$live) { $x = sprintf('%d-%02d-12', $by + $age, 1 + ($by + 5) % 12); $ev->execute(['person', $id, null, $t('DEAT'), $x, $x, $by + $age, $pl[$place], $by % 2 ? 'fièvre' : 'vieillesse']); } return $id; };
$wed = function ($a, $b, $y, $w, $place) use ($fam, $ev, $wit, $pdo, $t, $pl) { $fam->execute([$a, $b]); $f = (int) $pdo->lastInsertId(); $d = sprintf('%d-11-20', $y); $ev->execute(['family', null, $f, $t('MARR'), $d, $d, $y, $pl[$place], null]); $e = (int) $pdo->lastInsertId(); if ($w) { $wit->execute([$e, $w, 'témoin']); } };
$prev = 0; for ($i = 0; $i < 200; $i++) { $y = 1700 + $i; $a = $one($H[$i % 3], $S[$i % 4], 'male', $y, 30 + $i % 50, $i % 3, false, 0, $O[$i % 3]); $b = $one($F[$i % 3], $S[($i + 1) % 4], 'female', $y + 2, 40 + $i % 40, ($i + $i % 2) % 3, false, 0, ''); $wed($a, $b, $y + 25, $prev, $i % 3); $prev = $a; }
$z = $one('Zéphirin', 'VIVANTNOM', 'male', 1990, 0, 3, true, 0, 'Astronaute'); $u = $one('Ursule', 'SECRETNOM', 'female', 1800, 61, 4, false, 1, 'Espionne'); $wed($z, $b, 2015, $u, 3); $wed($a, $u, 1825, $z, 4);
// 🔒 des morts sans secret, mais : un lieu confidentiel (Cacheville), un mariage confidentiel avec son témoin, un décès confidentiel
$one('Achille', 'MAZAUD', 'male', 1760, 60, 5, false, 0, ''); require_once 'lib/visibilite.php'; vis_ensure($pdo); $pdo->prepare('INSERT INTO ' . VIS_TABLE . "(entity_type,entity_id,confidential) VALUES('place',?,1)")->execute([$pl[5]]);
$b1 = $one('Bastien', 'LACOMBE', 'male', 1770, 50, 0, false, 0, ''); $b2 = $one('Colette', 'DURAND', 'female', 1772, 50, 1, false, 0, ''); $wed($b1, $b2, 1795, $prev, 0); $pdo->exec('UPDATE events SET is_private=1 WHERE id=(SELECT max(id) FROM events)');
$c1 = $one('Donatien', 'DURAND', 'male', 1780, 55, 0, false, 0, ''); $pdo->exec('UPDATE events SET is_private=1 WHERE person_id=' . $c1 . ' AND event_type_id=' . $t('DEAT'));
// 🤝 « Son réseau » : trois liens à montrer ; pas : un vivant, un lien affectif, un nom sans fiche
require_once 'lib/relations_reseau.php'; rs_schema($pdo); $rel = $pdo->prepare('INSERT INTO person_relations(person_id,other_id,other_name,rel_type,year_from) VALUES(?,?,?,?,?)');
foreach ([[1, 3, '', 'voisin', 1730], [5, 7, '', 'employe', 1740], [2, 9, '', 'filleul', null], [1, 5, '', 'conflit', 1750], [401, 1, '', 'voisin', 2000], [1, null, 'Fulbert SANSFICHE', 'ami', 1760]] as $r) { $rel->execute($r); }
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const proc = spawn(php, [...phpArgs, '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const SECRET = /VIVANTNOM|Zéphirin|Vivantville|SECRETNOM|Ursule|Secretville|Astronaute|Espionne|Cacheville|SANSFICHE/i;
    const get = async (q, code = 200) => { const r = await fetch(base + 'api.php?action=' + q); assert.equal(r.status, code, q); return r.json(); };
    const dump = () => spawnSync(php, [...phpArgs, '-r', String.raw`$p = new PDO('sqlite:'.getenv('GENEALOGY_DATA_DIR').'/genealogy.sqlite'); $h = ''; foreach ($p->query("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")->fetchAll(PDO::FETCH_COLUMN) as $t) { $h = md5($h . $t . serialize($p->query('SELECT * FROM "' . $t . '"')->fetchAll(PDO::FETCH_NUM))); } echo $h;`], { encoding: 'utf8', env }).stdout;
    let browser = null;
    try {
        for (let i = 0; i < 150; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        await t('PHP : chaque donnée a son année ; ni vivant ni fiche confidentielle, comptés ou nommés, même avec vivants=1', async () => {
            // 400 personnes des 200 couples, et : Achille (lieu confidentiel), Bastien et Colette (mariage confidentiel), Donatien (décès confidentiel)
            const N = { ages_death: 403, lives: 403, ages_marriage: 400, firstnames: 404, surnames: 404, birthplaces: 403, causes: 403, occupations: 200, villages: 200 };
            for (const w of ['ages_death', 'lives', 'ages_marriage']) { const r = await get('diagram_epoques&what=' + w); assert.ok(r.rows.every(x => x.pid > 0 && x.pid !== 401 && x.pid !== 402 && x.pa !== 402), w + ' : la fiche de chaque âge, pour revérifier avant chaque sortie'); assert.equal(r.rows.some(x => x.pa > 0), w === 'ages_marriage'); }
            for (const w of [...Object.keys(N), 'months', 'links', 'links_acts', 'links_net']) for (const q of ['', '&vivants=1']) { const r = await get(`diagram_epoques&what=${w}${q}`); assert.ok(r.rows.length, w); assert.doesNotMatch(JSON.stringify(r), SECRET, w); if (N[w]) assert.equal(r.total, N[w], w); if (!w.startsWith('links')) assert.ok(r.rows.every(x => Number.isInteger(x.year)), w); }
            assert.equal((await get('diagram_epoques&what=months')).total, 1007, '404 naissances, 403 décès, 200 mariages : ni le mariage ni le décès confidentiels'); const { rows: net, free } = await get('diagram_epoques&what=links_net'); assert.equal(free, 1, 'le nom sans fiche est laissé de côté, et compté pour le dire'); assert.deepEqual(net.map(x => [x.kind, x.pa, x.pb, x.year]), [['voisin', 3, 1, 1730], ['employeur', 5, 7, 1740], ['marraine', 2, 9, '']], '« Son réseau » : qui a ce rôle, puis pour qui'); assert.equal((await get('diagram_epoques&what=links&top=400')).total, 401, 'les actes et « Son réseau » ensemble'); const l = await get('diagram_epoques&what=links_acts&top=400'); assert.ok(l.rows.every(x => x.kind === 'témoin' && x.a !== x.b)); assert.ok(!l.rows.some(x => /Bastien|Colette/.test(x.b)), 'le témoin d’un mariage confidentiel'); assert.equal(new Set(l.rows.map(x => x.a)).size, 199, 'les homonymes sont distingués');
            assert.equal(l.rows.length, 398, '199 témoins, chacun relié aux deux époux'); assert.equal(l.total, 398, 'les liens sont comptés'); assert.equal(l.limited, undefined); assert.ok(l.rows.every(x => x.pa > 0 && x.pb > 0 && x.pa !== x.pb), 'les fiches, pour revérifier avant chaque sortie');
            // un réseau trop chargé : coupé, et c'est dit ; les témoins ajoutés pour l'essai repartent ensuite
            const sql = q => { const x = spawnSync(php, [...phpArgs, '-r', `$p = new PDO('sqlite:'.getenv('GENEALOGY_DATA_DIR').'/genealogy.sqlite'); echo $p->exec(getenv('SQL'));`], { encoding: 'utf8', env: { ...env, SQL: q } }); assert.equal(x.status, 0, x.stderr); return Number(x.stdout); };
            assert.ok(sql("INSERT INTO event_witnesses(event_id,person_id,note) SELECT e.id, p.id, 'parrain' FROM events e JOIN persons p ON p.id<=5 WHERE e.family_id IS NOT NULL") > 900); const many = await get('diagram_epoques&what=links_acts&top=400'); assert.ok(many.rows.length <= 1200 && many.rows.length > 1150, String(many.rows.length)); assert.equal(many.limited, many.rows.length); assert.equal(many.total, many.rows.length); assert.ok(many.of > 2300, 'sur combien'); const slices = new Set(many.rows.map(x => Math.floor(x.year / 25))); assert.equal(slices.size, 8, 'toute la période, pas les premières années : ' + [...slices]); const half = many.rows.filter(x => x.year < 1825).length / many.rows.length; assert.ok(half > .4 && half < .6, 'le même rythme que la base : ' + half); assert.ok(many.rows.every((x, i) => !i || x.year >= many.rows[i - 1].year)); sql("DELETE FROM event_witnesses WHERE note='parrain'"); assert.equal((await get('diagram_epoques&what=links_acts&top=400')).total, 398);
            const few = await get('diagram_epoques&what=links_acts'), who = new Set(few.rows.flatMap(x => [x.pa, x.pb])); assert.ok(who.size > 100 && who.size <= 120, 'un réseau lisible sans rien régler : ' + who.size); assert.equal(few.of, 398); assert.equal(few.limited, few.rows.length); assert.ok(few.rows[0].year < 1760 && few.rows.at(-1).year > 1890);
        });
        await t('PHP : le sexe, la période, le nombre de noms et « Autres » ; une demande inconnue est refusée ; rien d’écrit', async () => {
            assert.equal((await get('diagram_epoques&what=lives&gender=male')).total, 202); assert.equal((await get('diagram_epoques&what=lives&gender=male&dg_from=1750&dg_to=1799')).total, 52); const r = await get('diagram_epoques&what=firstnames&top=3'); assert.equal(new Set(r.rows.map(x => x.label)).size, 4); assert.ok(r.rows.some(x => x.label === 'Autres')); assert.ok(!(await get('diagram_epoques&what=firstnames&top=3&others=0')).rows.some(x => x.label === 'Autres'));
            assert.equal((await get('diagram_epoques&what=occupations')).estimated, 200, 'métiers sans date : le nombre est donné'); assert.equal((await get('diagram_epoques&what=firstnames')).estimated, undefined);
            const before = dump(); assert.match(before, /^[0-9a-f]{32}$/); for (const w of ['lives', 'links', 'villages', 'occupations']) await get('diagram_epoques&what=' + w); assert.equal(dump(), before, 'une lecture n’écrit rien');
            await get('diagram_epoques&what=../../etc', 422); await get('diagram_epoques&what=lives&gender=x', 422); assert.equal((await get('diagram_epoques&what=lives')).capped, new Date().getFullYear() - 100);
        });
        await t('PHP : les anciens boutons (âges, survie) donnent aussi l’année, vide pour une personne cachée', async () => {
            const a = await get('diagram_numbers&what=ages_death'); assert.equal(a.items.filter(x => x.year === '').length, 2, 'la fiche confidentielle, le décès confidentiel'); const s = await get('diagram_famille&what=survival&by=century&scope=all'); assert.equal(s.rows.filter(x => x.year === '').length, 3, 'la confidentielle, le vivant, le décès confidentiel'); const m = await get('diagram_numbers&what=ages_marriage'); assert.ok(m.items.length > 400 && m.items.filter(x => x.year !== '').length === 400, 'le mariage confidentiel');
        });
        if (process.env.NO_BROWSER) { console.log('— NO_BROWSER : navigateur sauté'); return; }
        let chromium = null; try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (_) {} }
        if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
        browser = await chromium.launch();
        const D = '.h-dg-dlg', V = `${D} [data-dg-preview]`, S = `${D} [data-dgp-xsec="epoques"]`, B = `${D} [data-epo-app]`, there = { state: 'attached' }, squeeze = x => String(x).replace(/\s+/g, '');
        for (const [label, opts, dark] of [['1440 px', { viewport: { width: 1440, height: 900 } }, false], ['390 px sombre, mouvements réduits', { viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' }, true]]) {
            const ctx = await browser.newContext(opts), p = await ctx.newPage(), errors = [], off = []; p.setDefaultTimeout(60000); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { let mine = true; try { mine = r.request().frame() === p.mainFrame(); } catch (_) {} if (mine) off.push(r.request().url()); return r.abort(); }); // la carte de l'accueil vit dans son propre cadre
            await p.goto(base, { waitUntil: 'domcontentloaded', timeout: 120000 }); await p.waitForFunction(() => { const E = window.LCNDA_EXT; return window.LCNDA_APP?.state?.bootstrap && E?.openDiagramEditor && E.animeTemps && E.animeConstruit && E.animExport && E.openAnimStudio && E.diagramsInternals; }, null, { timeout: 120000 });
            if (dark) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); off.length = 0; // ce que l'accueil demande (carte…) n'est pas l'affaire de cet essai
            const tap = sel => p.$eval(sel, e => e.click()), text = sel => p.$eval(sel, e => e.textContent.replace(/\s+/g, ' '));
            const open = async (kind, spec) => { await p.evaluate(([k, x]) => { document.querySelectorAll('dialog').forEach(d => { if (d.open) d.close(); if (d.matches('.h-dg-dlg, .ui-export')) d.remove(); }); window.LCNDA_EXT.openDiagramEditor(null, { spec: x || { kind: k, ...window.LCNDA_EXT.diagramRender.KINDS[k].sample() }, name: 'Essai' }); }, [kind, spec || null]); await p.waitForSelector(`${V} svg`); };
            const unfold = sel => p.$eval(sel, e => { for (let x = e; x; x = x.parentElement) if (x.tagName === 'DETAILS') x.open = true; e.scrollIntoView(); });
            const fits = async sel => { const r = await p.$eval(sel, e => [document.documentElement.scrollWidth - innerWidth, e.scrollWidth - e.clientWidth, Math.round(e.getBoundingClientRect().right - innerWidth)]); assert.ok(r.every(x => x <= 1), `${sel} déborde : ${r.join(', ')}`); };
            const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, `${n}-${dark ? 390 : 1440}.png`) }); } };
            await t(`navigateur : l’éditeur de chaque sorte a sa barre ▶, le curseur change l’image, « Tout » rend le dessin fixe (${label})`, async () => {
                for (const k of dark ? ['violin', 'parliament', 'chord'] : KINDS) {
                    await open(k, demo(k)); await p.waitForSelector(`${D} .h-dgp-play`);
                    const r = await p.evaluate(([v, d]) => { const b = document.querySelector(d + ' .h-dgp-play'), pv = document.querySelector(v), i = b.querySelector('input[type=range]'), svg = () => pv.querySelector('svg').innerHTML, one = svg(); i.value = String(Number(i.max) / 2); i.dispatchEvent(new Event('input', { bubbles: true })); const mid = svg(); b.querySelector('[data-dgp-all]').click(); return { bouge: mid !== one, phrase: /dga-cap/.test(mid), rendu: !/dga-cap/.test(pv.innerHTML), animer: !!b.querySelector('[data-dgp-anim]'), film: !!b.querySelector('[data-dgp-video]') }; }, [V, D]);
                    assert.deepEqual(r, { bouge: true, phrase: true, rendu: true, animer: true, film: true }, k); await fits(`${D} .h-dgp-play`); await p.$eval(`${D} .h-dgp-play input[type=range]`, i => { i.value = String(Number(i.max) / 2); i.dispatchEvent(new Event('input', { bubbles: true })); }); await shot(k); }
            });
            await t(`navigateur : ▶ lit, ⏸ arrête (${label})`, async () => {
                await open('treemap', demo('treemap')); await p.waitForSelector(`${D} .h-dgp-play`); await tap(`${D} [data-dgp-p]`); await p.waitForFunction(v => /dga-cap/.test(document.querySelector(v)?.innerHTML || ''), V); const a = await p.$eval(V, e => e.querySelector('svg').innerHTML);
                await p.waitForFunction(([v, x]) => document.querySelector(v).querySelector('svg').innerHTML !== x, [V, a]); await tap(`${D} [data-dgp-p]`); assert.equal(await p.$eval(`${D} [data-dgp-p]`, e => e.textContent), '▶');
            });
            await t(`navigateur : ⚙️ 📅 Époque par époque — pourquoi, l’exemple, ↶, les réglages, 🎬 (${label})`, async () => {
                await open('treemap'); await tap(`${D} [data-dg-tab="perso"]`); await p.waitForSelector(S, there); await unfold(S); assert.match(squeeze(await text(S)), /avecuneannée:0/); assert.match(await text(S), /📊 Partir des données/); await fits(S); await shot('epoques-pourquoi');
                await tap(`${S} [data-epo-ex]`); await p.waitForSelector(`${S} [data-epo-ok]`, there); await p.waitForSelector(`${D} .h-dgp-play`);
                const undo = () => p.waitForFunction(() => { const b = [...document.querySelectorAll('#toast-region button')].filter(x => /Annuler/.test(x.textContent)).pop(); if (b) b.click(); return !!b; });
                await undo(); await p.waitForSelector(`${S} [data-epo-stop]`, there); await tap(`${S} [data-epo-ex]`); await p.waitForSelector(`${S} [data-epo-ok]`, there); await unfold(S); await fits(S); await shot('epoques');
                await p.$eval(`${S} [data-epo="mode"][value="cum"]`, e => { e.checked = true; e.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForFunction(q => document.querySelector(q + ' [data-epo="mode"][value="cum"]')?.checked, S);
                await p.$eval(`${S} [data-epo="dur"]`, e => { e.value = '5'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForFunction(d => Number(document.querySelector(d + ' .h-dgp-play input[type=range]')?.max) === 5, D);
                await tap(`${S} [data-dga-out]`); await p.waitForSelector('dialog.ui-export[open]'); const say = await text('dialog.ui-export[open]'); for (const w of ['MP4', 'WebM', 'GIF']) assert.ok(say.includes(w), w); await fits('dialog.ui-export[open]'); await shot('export');
            });
            await t(`navigateur : « 📊 Partir des données » → époque par époque : la base s’anime, sans vivant ni fiche confidentielle (${label})`, async () => {
                const take = async (k, what = '') => { await open(k); await tap(`${D} [data-dg-tab="app"]`); await p.waitForSelector(B, there); await unfold(B); await fits(B); await shot('donnees-' + k); if (what) await p.$eval(`${B} [data-epo-what]`, (e, v) => { e.value = v; }, what); await tap(`${B} [data-epo-go]`); await p.waitForFunction(([v, d]) => /sanslespersonnesvivantes/.test((document.querySelector(v)?.textContent || '').replace(/\s+/g, '')) && !!document.querySelector(d + ' .h-dgp-play'), [V, D]); assert.doesNotMatch(await p.$eval(D, e => e.innerHTML), SECRET, k); await shot('app-' + k + (what && '-' + what)); };
                for (const k of dark ? ['fasurvie'] : ['fasurvie', 'wordcloud', 'network', 'bump']) await take(k);
                await take('network', 'links_net'); await p.waitForFunction(() => /Nomssansfiche,laissésdecôté:1\./.test((document.querySelector('#toast-region')?.textContent || '').replace(/\s+/g, ''))); assert.match(await text(V), /voisin/);
            });
            if (!process.env.SANS_FILM) await t(`navigateur : un vrai GIF se fabrique (${label})`, async () => {
                const gif = await p.evaluate(async s => { const o = await window.LCNDA_EXT.animeConstruit.makeFilm(s, { kind: 'gif' }); const b = new Uint8Array(await o.blob.arrayBuffer()); let n = 0; for (let i = 0; i < b.length - 2; i++) if (b[i] === 0x21 && b[i + 1] === 0xf9 && b[i + 2] === 4) n++; return { ext: o.ext, head: String.fromCharCode(...b.slice(0, 6)), n }; }, { ...demo('radar'), o: { ...demo('radar').o, time: { dur: 2 } } }); assert.equal(gif.ext, 'gif'); assert.match(gif.head, /^GIF8/); assert.ok(gif.n >= 8, `${gif.n} images`);
            });
            await t(`navigateur : « 🎞 Animer » ouvre le Studio avec ce diagramme (${label})`, async () => {
                await open('treemap', demo('treemap')); await p.waitForSelector(`${D} [data-dgp-anim]`, there); await tap(`${D} [data-dgp-anim]`); await p.waitForSelector('dialog.an-dlg[open] canvas[data-an-cv]', there); await shot('studio');
            });
            await t(`navigateur : aucune erreur JavaScript, rien demandé à Internet pour ces diagrammes (${label})`, () => { assert.deepEqual(errors, []); assert.deepEqual(off.filter(u => !/tile|openstreetmap|geopf/.test(u)), []); });
            await ctx.close();
        }
    } finally { await browser?.close().catch(() => {}); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

(async () => {
    await sandbox();
    try { await serverPart(); } catch (e) { failed++; console.error('✗ base ou navigateur\n ', e && e.stack || e); }
    console.log(failed ? `\n${failed} échec(s), ${passed} réussite(s)` : `\nTout est bon : ${passed} vérifications`); process.exit(failed ? 1 : 0);
})();
