'use strict';
/**
 * 🌍 Diagrammes vus d'en haut, lot A : la Terre, de jour et de nuit (heritage-diagram-haut-a-def.js, heritage-diagram-haut-a.js).
 *   vhpays · vhfamille · vhrelief : ce que chaque sorte doit tenir (tests/lib/diagrammes-haut.js), puis des chiffres vérifiés à la main :
 *   surfaces de l'INSEE, villes françaises ou non selon l'année, distances, arrêt sur une date, comptes de lieux et de personnes, sommets.
 *   Ces chiffres passent par les calculs et par les textes écrits, jamais par l'allure du dessin.
 * Node seulement. Une seule sorte : HAUT_SEUL=vhpays node tests/test-diagrammes-haut-a.js
 */
const assert = require('node:assert/strict'), H = require('./lib/diagrammes-haut.js');
const FILES = ['heritage-diagram-haut-a-def.js', 'app-vue-haut-plan.js', 'heritage-diagram-haut-a.js'], TOUS = ['vhpays', 'vhfamille', 'vhrelief'], SEUL = process.env.HAUT_SEUL, SORTES = SEUL ? TOUS.filter(k => SEUL.split(',').includes(k)) : TOUS;
const t = H.compteur(), M = H.monde({files: FILES}), X = M.ext.diagramHautA;
const pret = f => X.pret(f), pres = (a, b, tol, quoi) => assert.ok(Math.abs(a - b) <= tol, `${quoi} : ${a} au lieu de ${b} (à ${tol} près)`);
const POUR = {
    'vhpays.nom': {terr: 'dep'}, 'vhpays.anE': {terr: 'europe'}, 'vhpays:forme.lat': {terr: 'main'}, 'vhpays:forme.lon': {terr: 'main'},
    'vhpays.arret': {__year: 1803}, 'vhpays.cadre': {__year: 1795}, 'vhpays.phrase': {__year: 1840}, 'vhpays.traitC': {trait: 3}, 'vhpays:rows.br': {parBr: true}, 'vhpays:rows.de': {__year: 1806},
    'vhfamille:rows.br': {br: 'Mazaud'}, 'vhrelief:forme.lat': {terr: 'main'}, 'vhrelief:forme.lon': {terr: 'main'},
};
const MUETS = {'vhpays.arret=10': 'une seule année ne montre pas trois longueurs d’arrêt : essayé plus bas, sur le film', 'vhfamille.eA': 'l’outil essaie l’an 3 : rien n’est plus ancien, rien ne change ; essayé plus bas avec 1900', 'vhfamille.trous': 'le pays de l’exemple n’a pas de trou ; essayé plus bas, avec le Cantal au milieu'};

/* ═════════ Des chiffres vérifiés à la main ═════════ */
const FA = (...a) => Float64Array.from(a), blancs = s => String(s).replace(/[\u00a0\u202f]/g, ' '), nombre = s => Number(blancs(s).replace(/[^\d]/g, ''));
const terr = async Q => (await pret(() => X.pays(Q))).R;
/** le dessin d'une sorte et ses phrases : T (les textes écrits, à la suite), notes (sous l'image) */
const lire = async (k, o = {}, x = {}) => { const b = await M.corps(M.spec(k, {...x, o})); return {...b, T: blancs(H.textes(b.svg).join(' | ')), notes: blancs((b.foot || []).map(f => f.text).join(' | '))}; };
/** la distance entre deux points de la Terre, en km (formule de haversine : rien à voir avec les calculs de l'app) */
const loin = ([la, lo], [lb, lp]) => { const r = Math.PI / 180, a = Math.sin((lb - la) * r / 2) ** 2 + Math.cos(la * r) * Math.cos(lb * r) * Math.sin((lp - lo) * r / 2) ** 2; return 2 * 6371.0088 * Math.asin(Math.sqrt(a)); };
const VILLES = {Paris: [48.857, 2.352], Ussel: [45.548, 2.309], Brest: [48.39, -4.486], Strasbourg: [48.58, 7.75], Metz: [49.12, 6.176], Nancy: [48.69, 6.18], Belfort: [47.64, 6.86], Bastia: [42.69, 9.44], Avignon: [43.95, 4.806], Nice: [43.71, 7.25], Chambéry: [45.57, 5.92], Genève: [46.204, 6.143], Bruxelles: [50.85, 4.35], Cologne: [50.937, 6.96], Amsterdam: [52.37, 4.9],
    Hambourg: [53.55, 9.993], Turin: [45.07, 7.686], Aoste: [45.737, 7.32], Gênes: [44.42, 8.93], Rome: [41.893, 12.483], Milan: [45.464, 9.19], Francfort: [50.11, 8.68], Madrid: [40.417, -3.7], Londres: [51.507, -.127]};

/** les anneaux d'un tracé (M, L, l, H, h, V, v, Z) ; dedans : un point y est-il (pair et impair) ; ou : le milieu d'un repère carré */
const anneaux = d => { const R = []; let c = null, x = 0, y = 0; for (const [, k, n] of d.matchAll(/([MLlHhVvmZz])([^MLlHhVvmZz]*)/g)) { const v = (n.match(/-?(?:\d*\.\d+|\d+)/g) || []).map(Number); if (/z/i.test(k)) continue; if (/[hv]/i.test(k)) { for (const w of v) { if (k === 'H') x = w; else if (k === 'h') x += w; else if (k === 'V') y = w; else y += w; c.push([x, y]); } continue; } for (let i = 0; i < v.length; i += 2) { if (k === 'l' || k === 'm') { x += v[i]; y += v[i + 1]; } else { x = v[i]; y = v[i + 1]; } if (/m/i.test(k) && !i) R.push(c = [[x, y]]); else c.push([x, y]); } } return R; };
const dedans = (R, x, y) => R.reduce((t1, r) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return t1 !== d; }, false);
const ou = (svg, cle) => { const i = svg.indexOf(`data-pc="lieu:${cle}"`), r = anneaux(svg.slice(i).match(/ d="([^"]+)"/)?.[1] || '')[0]; if (i < 0 || !r) { const m = svg.slice(i).match(/<rect x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)"/); assert.ok(i >= 0 && m, `le repère de ${cle}`); return [Number(m[1]) + Number(m[3]) / 2, Number(m[2]) + Number(m[3]) / 2]; } const X1 = r.map(p => p[0]), Y1 = r.map(p => p[1]); return [(Math.min(...X1) + Math.max(...X1)) / 2, (Math.min(...Y1) + Math.max(...Y1)) / 2]; };

async function chiffres() {
    await t('surfaces : une case d’un degré, deux carrés qui se chevauchent', () => {
        // R² × Δλ × (sin φ2 − sin φ1), avec R = 6 371,0088 km
        pres(X.km2(FA(0, 0, 1, 0, 1, 1, 0, 1)), 12363.7, .1, 'à l’équateur'); pres(X.km2(FA(0, 60, 1, 60, 1, 61, 0, 61)), 6088.4, .1, 'à 60° nord');
        const A = [FA(0, 0, 1, 0, 1, 1, 0, 1)], B = [FA(.5, .5, 1.5, .5, 1.5, 1.5, .5, 1.5)], R = X.reunir(A, B), P = X.couper(A, B); // 12 363,7 + 12 362,3 − 3 090,8
        pres(X.surface(P), 3090.8, .1, 'la partie commune'); pres(X.surface(R), 21635.2, .1, 'les deux réunis'); assert.ok(X.dans(R, .2, .2) && X.dans(R, 1.3, 1.3) && !X.dans(R, 1.3, .2) && !X.dans(P, .2, .2) && X.dans(P, .7, .7));
    });
    await t('surfaces : départements, pays et France, à côté des chiffres officiels', async () => {
        for (const [q, vrai, part] of [[{t: 'dep', nom: 'Corrèze'}, 5857, .01], [{t: 'dep', nom: 'Haute-Vienne'}, 5520, .01], [{t: 'dep', nom: 'Creuse'}, 5565, .01], [{t: 'dep', nom: 'Paris'}, 105, .02], [{t: 'monde', nom: 'Belgique'}, 30689, .03], [{t: 'auj'}, 551500, .015]]) pres(X.surface(await terr(q)), vrai, vrai * part, q.nom || 'France');
    });
    await t('distances : sur le plan, comme sur la Terre', async () => {
        const pr = X.plan(await terr({t: 'auj'}), [0, 0, 900, 900]); for (const [a, b] of [['Paris', 'Ussel'], ['Brest', 'Strasbourg'], ['Nice', 'Paris']]) { const [p, q] = [VILLES[a], VILLES[b]].map(([la, lo]) => pr.p(lo, la)), vrai = loin(VILLES[a], VILLES[b]); pres(Math.hypot(p[0] - q[0], p[1] - q[1]) / pr.k, vrai, vrai * .015, `${a}-${b}`); }
        const [x, y] = pr.p(2.309, 45.548), [lo, la] = pr.inv(x, y); pres(lo, 2.309, 1e-6, 'longitude'); pres(la, 45.548, 1e-6, 'latitude');
    });
    if (SORTES.includes('vhpays')) {
        await t('vhpays : les villes françaises, année par année', async () => {
            for (const [an, oui, non] of [[1766, 'Paris Nancy Strasbourg', 'Bastia Avignon Nice Chambéry'], [1770, 'Bastia', 'Avignon'], [1794, 'Avignon Nice Chambéry', 'Bruxelles Genève'], [1800, 'Bruxelles Genève Cologne', 'Turin Rome Amsterdam'], [1811, 'Rome Hambourg Amsterdam Bruxelles Turin Aoste Gênes Genève Cologne', 'Milan Francfort Madrid Londres'],
                [1820, 'Strasbourg Bastia Avignon', 'Nice Chambéry Bruxelles Turin'], [1865, 'Nice Chambéry Strasbourg', 'Genève'], [1900, 'Nancy Belfort Nice', 'Strasbourg Metz'], [1925, 'Strasbourg Metz', 'Genève']]) {
                const R = await terr({t: 'france', an}); for (const [L, dedans] of [[oui, true], [non, false]]) for (const v of L.split(' ')) assert.equal(X.dans(R, VILLES[v][1], VILLES[v][0]), dedans, `${v} en ${an} : ${dedans ? 'devrait être française' : 'ne devrait pas être française'}`);
            }
        });
        await t('vhpays : le film reste sur les dates importantes', async () => {
            const T1 = (an, arret) => X.tenir({terr: 'france', arret}, an); await pret(() => X.changements({terr: 'france'})); assert.equal(X.changements({terr: 'france'}).length, 19);
            // 1802 est un changement ; 1815 aussi, et le suivant est en 1860
            assert.deepEqual([T1(1804, 2), T1(1804, 0), T1(1790, 2), T1(1825, 10), T1(1826, 10), T1(1825, 2)], [1802, 1804, 1790, 1815, 1826, 1825]);
            for (const [arret, dit] of [[10, 'Frontières de 1815'], [2, 'Frontières de 1825']]) assert.ok((await lire('vhpays', {__year: 1825, arret})).T.includes(dit), `arrêt de ${arret} ans : « ${dit} »`);
        });
        await t('vhpays : les lieux comptés sont ceux du pays montré', async () => {
            // l'exemple : 8 lieux dans l'Empire de 1811 ; Anvers, Rome et Hambourg n'y sont plus aujourd'hui (avec les pays voisins, Anvers reste dans l'image, en Belgique) ; dans le film, Hambourg n'arrive qu'en 1812
            for (const [o, n] of [[{}, 8], [{reste: ''}, 8], [{terr: 'auj', reste: ''}, 5], [{terr: 'auj'}, 6], [{__year: 1811}, 7], [{__year: 1812}, 8]]) { const d = blancs((await lire('vhpays', o)).desc); assert.ok(d.includes(`${n} lieux de la famille`), `${JSON.stringify(o)} : ${d}`); }
            const f = X.aLAnnee(M.spec('vhpays'), 1812), b = await M.corps(f); assert.equal(f.o.__year, 1811, 'le film reste sur 1811'); assert.ok(blancs(b.desc).includes('8 lieux') && b.svg.includes('data-pc="lieu:hambourg"'), 'Hambourg (1812) apparaît pendant l’arrêt sur 1811');
            assert.equal((X.blocs.annees(M.spec('vhpays')).match(/<li>/g) || []).length, 19, 'les dates importantes, dans la fenêtre');
        });
    }
    if (SORTES.includes('vhfamille')) {
        await t('vhfamille : un trou au milieu du pays, bouché ou gardé', async () => {
            // six départements tout autour du Cantal (5 726 km²)
            const L = [['Tulle', 45.267, 1.772], ['Clermont-Ferrand', 45.778, 3.087], ['Le Puy-en-Velay', 45.043, 3.885], ['Mende', 44.518, 3.5], ['Rodez', 44.351, 2.573], ['Cahors', 44.448, 1.441]].map(([nom, lat, lon]) => ({nom, cle: nom, lat, lon, n: 5, p: 1, de: 1800, a: 1900, br: ''})), F = trous => pret(() => X.familleDe(L, {maille: 'dep', min: 1, trous})), plein = await F(true), creux = await F(false);
            assert.deepEqual([plein.n, plein.bouches, creux.n, creux.bouches], [6, 1, 6, 0]); pres(X.surface(plein.R) - X.surface(creux.R), 5726, 5726 * .015, 'le Cantal'); assert.ok(X.dans(plein.R, 2.44, 44.926) && !X.dans(creux.R, 2.44, 44.926), 'Aurillac');
            const rows = L.map(l => ({lieu: l.nom, n: '5', p: '1', br: '', de: '1800', a: '1900', lat: String(l.lat), lon: String(l.lon)})); assert.ok((await lire('vhfamille', {}, {rows})).T.includes('1 trou bouché')); assert.ok(!/trou/.test((await lire('vhfamille', {trous: false}, {rows})).T));
        });
        await t('vhfamille : la carte d’identité de l’exemple, recomptée', async () => {
            const km = b => nombre(b.T.match(/Superficie \| ([\d ]+) km²/)[1]), b = await lire('vhfamille'); for (const x of ['10 départements · 1 exclave', 'Ussel | capitale', 'Ussel, 38 événements', '114 personnes, de 1640 à 1921', 'Paris, depuis 1845', 'Puy de Sancy, 1 886 m']) assert.ok(b.T.includes(x), `« ${x} » dans : ${b.T}`);
            pres(km(b), 59711, 600, 'les dix départements'); // 5857 + 5520 + 5565 + 5726 + 7970 + 5217 + 9060 + 8735 + 5956 + 105
            const c = await lire('vhfamille', {min: 20}); assert.ok(c.T.includes('2 départements') && c.T.includes('49 personnes'), c.T); pres(km(c), 11377, 114, 'Corrèze (38 + 19 événements) et Haute-Vienne (24)');
            assert.ok(blancs(X.blocs.famille(M.spec('vhfamille', {o: {min: 20}}))).includes('Zones réunies : 2, sur 10'));
        });
        await t('vhfamille : l’époque, la branche, la capitale choisie, le film', async () => {
            for (const [o, L] of [[{eA: 1900}, ['5 départements', '75 personnes']], [{eB: 1700}, ['2 départements', '44 personnes']], [{br: 'Durand'}, ['3 départements', '25 personnes', 'Aurillac | capitale']], [{cap: 'Limoges'}, ['Limoges | capitale', 'Limoges, 24 événements']], [{cap: 'Brive-la-Gaillarde'}, ['Brive-la-Gaillarde | capitale']],
                [{__year: 1700}, ['2 départements', 'environ 7 personnes, de 1640 à 1700']]]) { const b = await lire('vhfamille', o); for (const x of L) assert.ok(b.T.includes(x) || b.T.replace(/ \| /g, ' ').includes(x), `${JSON.stringify(o)} : « ${x} » dans : ${b.T}`); } // en 1700 : 21 × 60/281 + 12 × 35/249 + 1 (Aurillac, au moins une) = 7,2
            assert.ok((await lire('vhfamille', {__year: 1700})).notes.includes('estimée'), 'la population du film est dite estimée');
        });
        await t('vhfamille : de jour, chaque zone a la couleur de la branche qui y a le plus vécu', async () => {
            const rows = [['Ussel', 9, 'Mazaud', 45.548, 2.309], ['Tulle', 4, 'Lacombe', 45.267, 1.772], ['Brive-la-Gaillarde', 6, 'Lacombe', 45.159, 1.533], ['Limoges', 3, 'Durand', 45.834, 1.262], ['Guéret', 2, 'Mazaud', 46.171, 1.872]].map(([lieu, n, br, lat, lon]) => ({lieu, n: String(n), p: '1', br, de: '1800', a: '1900', lat: String(lat), lon: String(lon)})), voir = async o => { const b = await lire('vhfamille', {vue: 'jour', idc: false, ...o}, {rows}), C = Object.fromEntries(b.legend.map(l => [l.label, l.color])), pays = b.svg.slice(b.svg.indexOf('data-pc="pays"'), b.svg.indexOf('data-pc="contour"')), Z = [...pays.matchAll(/<path d="([^"]+)" fill="(#[0-9a-f]{6})" stroke="/g)].map(m => ({c: m[2], R: anneaux(m[1])})); return {C, sous: cle => Object.keys(C).find(k => C[k] === Z.filter(z => dedans(z.R, ...ou(b.svg, cle))).pop()?.c)}; };
            // la Corrèze : 9 événements Mazaud, 4 + 6 = 10 Lacombe ; la Haute-Vienne : Durand ; la Creuse : Mazaud
            const a = await voir({}); assert.deepEqual(['ussel', 'limoges', 'gueret'].map(a.sous), ['Lacombe', 'Durand', 'Mazaud']); assert.equal(new Set(Object.values(a.C)).size, 3);
            const c = await voir({maille: 'com'}); assert.ok(!c.C.Lacombe || c.sous('tulle') === 'Lacombe', 'par commune, chacune la sienne');
        });
    }
    if (SORTES.includes('vhrelief')) {
        await t('vhrelief : les plus hauts sommets', async () => {
            for (const [nom, haut, alt] of [['Corrèze', 'Mont Bessou', 976], ['Puy-de-Dôme', 'Puy de Sancy', 1886], ['Cantal', 'Plomb du Cantal', 1855], ['Savoie', 'Grande Casse', 3855], ['Haute-Savoie', 'Mont Blanc', 4806]]) { const R = await terr({t: 'dep', nom}), s = await pret(() => X.plusHaut(R)); assert.equal(s.nom, haut, nom); pres(s.alt, alt, 3, haut); }
        });
        await t('vhrelief : chaque ville est posée sur la feuille de son altitude, mesuré sur le dessin', async () => {
            // l'altitude du centre des douze villes de l'exemple (IGN), et les feuilles dessinées sous elles ; près d'un bord, la pente adoucie peut décaler d'un étage : 170 m au plus
            const ALT = {ussel: 622, tulle: 281, mende: 847, rodez: 533, aurillac: 626, 'clermont-ferrand': 430, gueret: 516, moulins: 207, 'le-puy-en-velay': 623, cahors: 143, 'saint-etienne': 628, privas: 265};
            for (const [o, au] of [[{}, 8], [{nbE: 4}, 9], [{nbE: 10}, 5], [{couleurs: 'teinte', teinte: '#7c3aed'}, 8]]) {
                const b = await lire('vhrelief', o), E = b.legend.filter(l => /^plus de/.test(l.label)).map(l => ({z: nombre(l.label), c: l.color})), pays = b.svg.slice(b.svg.indexOf('data-pc="pays"'), b.svg.indexOf('data-pc="limites"')); assert.ok(E.length >= 3 && E.every((e, i) => !i || e.z > E[i - 1].z), `des étages de plus en plus hauts : ${E.map(e => e.z)}`); assert.equal(new Set(E.map(e => e.c)).size, E.length, 'une couleur par étage');
                const F = E.map(e => ({...e, R: [...pays.matchAll(/<path d="([^"]+)" fill="(#[0-9a-f]{6})" stroke="/g)].filter(m => m[2] === e.c).flatMap(m => anneaux(m[1]))})); let justes = 0; for (const [cle, z] of Object.entries(ALT)) { const p = ou(b.svg, cle), i = F.findLastIndex(f => dedans(f.R, ...p)), bas = i < 0 ? 0 : F[i].z, haut = F[i + 1]?.z ?? 9999; assert.ok(z > bas - 170 && z < haut + 170, `${cle} (${z} m) est sur la feuille de ${bas} à ${haut} m`); if (z >= bas && z < haut) justes++; } assert.ok(justes >= au, `${JSON.stringify(o)} : ${justes} villes sur 12 exactement à leur étage`);
            }
            const n = async o => { const v = (await lire('vhrelief', o)).svg; return new Set([...v.slice(v.indexOf('data-pc="pays"'), v.indexOf('data-pc="limites"')).matchAll(/<path d="[^"]+" fill="(#[0-9a-f]{6})" stroke="/g)].map(m => m[1])).size; }, [n3, n12, n0] = [await n({nbE: 3}), await n({nbE: 12}), await n({avance: 0, nbE: 12})]; assert.ok(n3 >= 2 && n3 <= 3 && n0 === 0, `${n3} et ${n0} feuilles : trois étages demandés, trois feuilles au plus (un étage trop petit pour être vu n’est pas dessiné) ; au début du film, le pays est tout plat`); assert.ok(n12 >= 9, `${n12} feuilles pour douze étages`);
        });
        await t('vhrelief : hors de France, l’app dit ce qu’elle ne sait pas', async () => {
            assert.match((await lire('vhrelief', {terr: 'monde', nom: 'Belgique'})).T.replace(/ \| /g, ' '), /ne connaît pas les altitudes de ce territoire/); assert.match((await lire('vhrelief', {terr: 'france', an: 1811})).notes, /En hachures grises : hors de la France d’aujourd’hui, l’app ne connaît pas les altitudes/); assert.doesNotMatch((await lire('vhrelief', {terr: 'dep', nom: 'Corrèze'})).notes, /ne connaît pas les altitudes/);
        });
    }
    await t('aucune étiquette ne touche le tour noir', async () => { for (const k of SORTES) for (const W of [900, 390]) { const e = H.ecartCadre((await M.corps(M.spec(k), W)).svg); assert.ok(e !== null && e > 1.2, `${k} ${W} : ${e} px`); } });
    await t('« Je veux représenter… » : les mots qui mènent à ces diagrammes, et ceux qui n’y mènent pas', () => {
        const su = q => M.ext.diagramAssistantWords.find(w => w.rx.test(` ${q} `))?.kind, dits = {vhfamille: ['si ma famille etait un pays', 'le pays de ma famille', 'le drapeau de ma famille'], vhpays: ['les lumieres de la nuit dans les frontieres de l empire', 'les frontieres de 1811', 'les lumieres de la france vues de l espace'], vhrelief: ['le relief de ma region', 'une maquette de montagne en carton', 'les montagnes et les vallees']};
        for (const [k, L] of Object.entries(dits)) L.forEach(q => assert.equal(su(q), k, q)); ['ou sont nes mes ancetres', 'la carte d identite de mon grand pere', 'mes ancetres du pays basque', 'les prenoms les plus donnes', 'les migrations de la famille'].forEach(q => assert.equal(su(q), undefined, q));
        assert.ok(M.ext.diagramAssistantWords.every(w => Object.prototype.toString.call(w.rx) === '[object RegExp]' && w.kind && w.reason));
    });
    await t('aucune demande sur Internet', () => assert.deepEqual(M.demandes, []));
}

(async () => {
    await H.eprouve(t, M, SORTES, {pour: POUR, muets: MUETS});
    await H.donnees(t, FILES, SORTES);
    await chiffres();
    t.fin();
})();
