'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🗺️ Six cartes de plus, vague 3 (assets/js/heritage-diagram-cartes-plus3.js) :
 *   ↔️ avant / après · ▦ petites cartes en série · 📍 carte en pics · ‰ rapportée à la population · ▩ carte à deux chiffres · 🔲 carte en grille
 *     node tests/test-diagramme-cartes-plus3.js        (captures : SHOTS=dossier node tests/test-diagramme-cartes-plus3.js)
 *  1. Bac à sable (sans navigateur) : chaque carte rangée dans « Cartes », son exemple, ses réglages (le premier choix réglé au
 *     départ) ; avant / après : deux panneaux au même cadrage et à la même échelle ; petites cartes : une par siècle ou par
 *     génération, même cadrage, même échelle ; pics : hauteur ∝ nombre, dessinés du fond vers l'avant ; pour 1 000 habitants :
 *     taux = nombre / population × 1 000 (les vrais chiffres de l'Insee), départements sans chiffre hachurés, la source avec ↗ ;
 *     deux chiffres : 3 × 3 couleurs, légende carrée de 9 cases ; grille : 96 départements, 42 pays, sans deux carrés au même
 *     endroit ; le 🗺 fond de ⚙️ Personnaliser passe par drawBase ; textes piégés échappés ; textes traduits (7 langues) ;
 *  2. serveur (base neuve, familles inventées MAZAUD, LACOMBE, DURAND) : les données ne donnent jamais un vivant ni une fiche
 *     confidentielle ;
 *  3. navigateur (Playwright ; sinon sauté) à 1440 px, 390 px et en sombre : les six cartes dans la galerie « Nouveau diagramme »,
 *     dessinées dans l'aperçu, « Depuis l'app », export SVG valide (et image), mode consultation, pas de défilement de côté,
 *     aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
const KINDS = ['beforeafter', 'smallmaps', 'spikemap', 'ratemap', 'bivarmap', 'tilegrid'];
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');

/* ═════ 1. Bac à sable ═════ */
const readFile = url => fs.readFileSync(path.join(appRoot, String(url).split('?')[0]));
const sb = { window: {}, console, setTimeout, clearTimeout, performance, TextDecoder, Response, Blob, DecompressionStream, Intl, Math, JSON,
    fetch: async url => { const b = readFile(url); return { ok: true, status: 200, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; } };
const STORE = new Map(); sb.localStorage = { getItem: k => (STORE.has(k) ? STORE.get(k) : null), setItem: (k, v) => STORE.set(k, String(v)), removeItem: k => STORE.delete(k) };
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-cartes-plus3.js']) vm.runInContext(src('assets/js/' + f), sb, { filename: f });
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, GC = ext.diagramCartes, P3 = ext.diagramCartesPlus3;
const SGF = JSON.parse(zlib.gunzipSync(readFile('assets/data/tn2-sgf-recensements.json.gz')).toString('utf8'));
/** un dessin, fonds chargés (comme dans l'aperçu et à l'export) */
const draw = async (kind, spec, W = 900) => { const s = await R.KINDS[kind].resolve({ kind, ...JSON.parse(JSON.stringify(spec)) }); const svg = R.svg(s, W); assert.doesNotMatch(svg, /Chargement/, kind + ' : fond chargé'); return svg; };
const attrs = (svg, re) => [...svg.matchAll(re)];
const place = (n, lat, lon) => `${n} ${lat}, ${lon}`;
const ev = (label, date, what, pid, extra = {}) => ({ label, date: String(date), what, pid, name: `Personne ${pid}`, ...extra });
const TULLE = place('Tulle', 45.2694, 1.768), NAVES = place('Naves', 45.3118, 1.7521), AURILLAC = place('Aurillac', 44.926, 2.441), PARIS = place('Paris', 48.857, 2.352), CHAMBERY = place('Chambéry', 45.564, 5.917), LIMOGES = place('Limoges', 45.833, 1.262);

const sandbox = async () => {
    await t('les six cartes sont rangées dans « Cartes », avec exemple, « Depuis l’app » et réglages (le premier choix réglé au départ)', async () => {
        for (const k of KINDS) {
            const K = R.KINDS[k]; assert.ok(K, k); assert.equal(K.group, 'Cartes', k); assert.ok(K.icon && K.label, k);
            assert.equal(typeof K.render, 'function'); assert.ok(K.fromApp?.html && K.fromApp?.bind, k + ' : Depuis l’app'); assert.equal(typeof K.resolve, 'function');
            const s = K.sample(); assert.ok(s.rows.length >= 100, k + ' : un exemple fourni'); assert.ok(s.rows.every(r => /MAZAUD|LACOMBE|DURAND/.test(r.name)), 'familles inventées');
            for (const o of K.options.filter(x => x.type === 'select' && !GC.mapOpts().some(m => m.k === x.k) && !['placeLabels', 'legend', 'palette', 'titleAlign', 'bg'].includes(x.k))) {
                // sans réglage, le dessin prend ce que dit le code (DEF) : c'est le premier choix du menu
                const DEF = {what: 'births', a: 'births', b: 'departures'}, v = s.o?.[o.k] ?? DEF[o.k] ?? ''; assert.equal(String(v), String(o.choices[0][0]), `${k}.${o.k} : le premier choix au départ`);
            }
            const svg = R.svg({ kind: k, ...s }, 480); assert.match(svg, /^<svg /); // la vignette de la galerie : sans attendre
        }
        const idx = src('index.php'), i2 = idx.indexOf('heritage-diagram-cartes-plus2.js'), i3 = idx.indexOf('heritage-diagram-cartes-plus3.js?v=');
        assert.ok(i2 > 0 && i3 > i2 && idx.slice(i2, i3).split('\n').length === 2, 'chargé juste après heritage-diagram-cartes-plus2.js, avec ?v=1');
    });

    await t('↔️ avant / après : deux panneaux au même cadrage, même échelle, périodes choisies', async () => {
        const rows = [ev(TULLE, 1750, 'n', 1), ev(TULLE, 1760, 'n', 2), ev(TULLE, 1770, 'n', 3), ev(NAVES, 1780, 'n', 4), ev(PARIS, 1850, 'n', 5), ev(PARIS, 1855, 'n', 6), ev(TULLE, 1860, 'n', 7), ev(TULLE, 1800, 'd', 1)];
        const svg = await draw('beforeafter', { o: { map: 'fr', from1: '1700', to1: '1799', from2: '1800', to2: '1899', title: '' }, rows });
        const P = attrs(svg, /data-cq3-panel="(\d)" data-cq3-proj="([^"]+)" data-cq3-n="(\d+)"/g);
        assert.equal(P.length, 2, 'deux panneaux'); assert.equal(P[0][2], P[1][2], 'même projection, même cadrage, même zoom'); assert.deepEqual(P.map(p => Number(p[3])), [4, 3], 'naissances par période');
        assert.equal((svg.match(/data-geo-map=/g) || []).length, 2);
        // même échelle : rayon / √n identique dans les deux panneaux
        const k = attrs(svg, /class="cq3-dot" data-n="(\d+)" cx="[^"]+" cy="[^"]+" r="([\d.]+)"/g).map(m => Number(m[2]) / Math.sqrt(Number(m[1])));
        assert.ok(k.length >= 3 && k.every(x => Math.abs(x - k[0]) < .05), 'r ∝ √n partout : ' + k.join(', '));
        assert.match(svg, /Avant · 1700–1799 · 4/); assert.match(svg, /Après · 1800–1899 · 3/);
        const auto = await draw('beforeafter', { o: { map: 'fr' }, rows }); const P2 = attrs(auto, /data-cq3-n="(\d+)"/g).map(m => Number(m[1]));
        assert.equal(P2[0] + P2[1], 7, 'sans période : coupé au milieu des dates, rien de perdu');
        const deps = await draw('beforeafter', { o: { map: 'fr', draw: 'deps', to1: '1799', from2: '1800' }, rows }); assert.equal((deps.match(/data-cq3-panel=/g) || []).length, 2); assert.match(deps, /Corrèze \(19\) : 4/);
        const phone = await draw('beforeafter', { o: { map: 'fr' }, rows }, 380); const tr = attrs(phone, /data-cq3-panel="\d" data-cq3-proj="[^"]+" data-cq3-n="\d+" transform="translate\(([\d.]+) ([\d.]+)\)"/g);
        assert.ok(tr.length === 2 && Number(tr[0][1]) === 0 && Number(tr[1][1]) === 0 && Number(tr[1][2]) > Number(tr[0][2]), 'téléphone : l’un sous l’autre');
    });

    await t('▦ petites cartes : une par siècle (ou par génération), même cadrage, même échelle', async () => {
        const s = R.KINDS.smallmaps.sample(), births = s.rows.filter(r => r.what === 'n'), cents = new Set(births.map(r => Math.floor(Number(r.date) / 100)));
        const svg = await draw('smallmaps', s);
        const P = attrs(svg, /data-cq3-panel="(\d+)" data-cq3-key="(-?\d+)" data-cq3-proj="([^"]+)" data-cq3-n="(\d+)"/g);
        assert.equal(P.length, cents.size, `une petite carte par siècle (${cents.size})`); assert.equal(new Set(P.map(p => p[3])).size, 1, 'même cadrage partout');
        assert.deepEqual(P.map(p => Number(p[2])), [...cents].sort((a, b) => a - b).map(c => c * 100), 'dans l’ordre des siècles');
        assert.equal(P.reduce((a, p) => a + Number(p[4]), 0), births.length, 'toutes les naissances comptées une fois');
        const k = attrs(svg, /class="cq3-dot" data-n="(\d+)" cx="[^"]+" cy="[^"]+" r="([\d.]+)"/g).filter(m => Number(m[2]) > 1.7).map(m => Number(m[2]) / Math.sqrt(Number(m[1])));
        assert.ok(k.every(x => Math.abs(x - k[0]) < .05), 'même échelle des ronds dans toutes les petites cartes');
        const gen = await draw('smallmaps', { ...s, o: { ...s.o, by: 'gen' } }), gens = new Set(births.map(r => r.gen));
        assert.equal((gen.match(/data-cq3-panel=/g) || []).length, gens.size, 'une par génération'); assert.match(gen, /Gén\. 7/);
        const deps = await draw('smallmaps', { ...s, o: { ...s.o, draw: 'deps', cols: 2 } }); assert.equal((deps.match(/data-cq3-panel=/g) || []).length, cents.size);
        // 2 par rangée : la 3e carte commence une nouvelle rangée
        const tr = attrs(deps, /data-cq3-n="\d+" transform="translate\(([\d.]+) ([\d.]+)\)"/g); assert.equal(Number(tr[2][1]), 0); assert.ok(Number(tr[2][2]) > Number(tr[0][2]));
    });

    await t('📍 carte en pics : hauteur ∝ nombre, du fond vers l’avant', async () => {
        const rows = [...Array(6)].map((_, i) => ev(TULLE, 1800 + i, 'n', i + 1)).concat([...Array(3)].map((_, i) => ev(PARIS, 1800 + i, 'n', 20 + i)), [ev(AURILLAC, 1810, 'n', 30)], [ev(LIMOGES, 1820, 'd', 31)]);
        const svg = await draw('spikemap', { o: { map: 'fr', title: '' }, rows });
        const S = attrs(svg, /class="cq3-spike" data-n="(\d+)" data-h="([\d.]+)" data-y="([\d.]+)"/g).map(m => ({ n: Number(m[1]), h: Number(m[2]), y: Number(m[3]) }));
        assert.deepEqual(S.map(s => s.n).sort((a, b) => a - b), [1, 3, 6], 'un pic par lieu (les naissances seulement)');
        const ratio = S.map(s => s.h / s.n); assert.ok(ratio.every(r => Math.abs(r - ratio[0]) < .02), 'hauteur ∝ nombre : ' + ratio.join(', '));
        assert.ok(S.every((s, i) => !i || s.y >= S[i - 1].y), 'dessinés du haut (fond) vers le bas (devant)'); assert.equal(S[0].n, 3, 'Paris, le plus au nord, d’abord');
        const d = await draw('spikemap', { o: { map: 'fr', what: 'deaths' }, rows }); assert.equal((d.match(/class="cq3-spike"/g) || []).length, 1, 'les décès');
        const per = await draw('spikemap', { o: { map: 'fr', from: '1803', to: '1810' }, rows }); assert.deepEqual(attrs(per, /class="cq3-spike" data-n="(\d+)"/g).map(m => Number(m[1])).sort(), [1, 3]);
    });

    await t('‰ pour 1 000 habitants : taux = nombre / population × 1 000 (Insee), sans chiffre → hachuré, jamais inventé', async () => {
        P3.setPopulation(SGF);
        const POP = P3.parsePop(SGF); assert.equal(POP.years.length, 18); assert.deepEqual([POP.years[0], POP.years[POP.years.length - 1]], [1801, 1921]);
        const T234 = SGF.data.REC_T234, U = n => SGF.units.findIndex(u => u[0] === n), col = SGF.tables.find(x => x.id === 'REC_T234').cols.findIndex(c => /aux divers recensements, 1851/.test(c));
        const pop = n => T234.find(r => r[0] === U(n))[col + 1];
        const correze = pop('Corrèze'), seine = pop('Seine'); assert.ok(correze > 250000 && seine > 1e6, 'les vrais chiffres de 1851');
        const rows = [...Array(10)].map((_, i) => ev(TULLE, 1850, 'n', i + 1, { zone: '19' })).concat([...Array(4)].map((_, i) => ev(PARIS, 1849, 'n', 20 + i, { zone: '75' })), [...Array(3)].map((_, i) => ev(CHAMBERY, 1851, 'n', 30 + i)), [ev(AURILLAC, 1700, 'n', 40)]);
        const svg = await draw('ratemap', { o: { map: 'fr', census: '1851', title: '' }, rows });
        assert.match(svg, /data-cq3-census="1851"/);
        const nf = v => new Intl.NumberFormat('fr-FR', { maximumSignificantDigits: 3 }).format(v);
        assert.ok(svg.includes(`Corrèze (19) : ${nf(10 / correze * 1000)} pour 1 000 habitants · 10 / ${new Intl.NumberFormat('fr-FR').format(correze)} (1851)`), 'Corrèze : 10 / population × 1 000');
        assert.ok(svg.includes(`Paris (75) : ${nf(4 / seine * 1000)} pour 1 000 habitants · 4 / `), 'Paris : compté dans la Seine d’alors');
        assert.match(svg, /Hauts-de-Seine \(92\) : [^<]* · 4 \/ [^<]*Seine d’alors \(75, 92, 93, 94\)/, 'les quatre départements de la Seine : le même taux');
        const nopop = svg.match(/data-cq3-nopop="([^"]*)"/)[1].split(',');
        for (const d of ['73', '74', '06', '65']) assert.ok(nopop.includes(d), d + ' : pas de chiffre en 1851 (Savoie avant 1860, Nice, Hautes-Pyrénées absentes du tableau)');
        const hatched = attrs(svg, /<path class="dgm-z" d="[^"]+" fill="url\(#(cq3h[^)]+)\)"><title>([^<]+)<\/title>/g);
        assert.equal(hatched.length, nopop.length, 'chaque département sans chiffre est hachuré'); assert.ok(hatched.every(m => /pas de chiffre de population \(1851\)/.test(m[2])));
        assert.match(svg, new RegExp(`<pattern id="${hatched[0][1]}"`), 'le motif des hachures est dans le dessin');
        assert.doesNotMatch(svg, /Savoie \(73\) : [\d,]+ pour 1 000/, 'Chambéry (Savoie, 1851) : aucun taux inventé');
        assert.match(svg, /<a href="https:\/\/www\.insee\.fr\/fr\/statistiques\/2653233" target="_blank" rel="noopener"><text class="cq3-popsrc"[^>]*>Population : Insee[^<]*Licence Ouverte 2\.0 ↗<\/text><\/a>/, 'la source, avec ↗');
        assert.match(svg, /pas de chiffre de population/, 'dans la légende aussi');
        // le recensement le plus proche du milieu des dates (25 ans autour) ; Belfort avant 1872 = tout le Haut-Rhin
        const auto = await draw('ratemap', { o: { map: 'fr' }, rows }); assert.match(auto, /data-cq3-census="1851"/);
        const y1801 = P3.popFor(POP, 1801), y1876 = P3.popFor(POP, 1876);
        assert.equal(y1801.byDep.get('68'), y1801.byDep.get('90'), '1801 : le Haut-Rhin d’alors couvre 68 et 90'); assert.notEqual(y1876.byDep.get('68')?.n, y1876.byDep.get('90')?.n, '1876 : Belfort à part');
        assert.equal(y1801.byDep.get('73'), undefined, 'Savoie : pas encore française en 1801');
        const r = P3.rates(new Map([['19', 10], ['75', 4]]), P3.popFor(POP, 1851)); assert.equal(r.find(x => x.n === 'Corrèze').rate, 10 / correze * 1000);
    });

    await t('▩ deux chiffres : 3 × 3 couleurs, légende carrée de 9 cases, couleurs selon les tiers', async () => {
        const rows = [];
        let pid = 1; const born = (p, n, diedAt = null) => { for (let i = 0; i < n; i++, pid++) { rows.push(ev(p, 1800, 'n', pid)); if (diedAt) rows.push(ev(diedAt, 1850, 'd', pid)); } };
        born(TULLE, 9); born(AURILLAC, 1, PARIS); born(AURILLAC, 0); born(LIMOGES, 5, PARIS); born(CHAMBERY, 3, TULLE);
        const svg = await draw('bivarmap', { o: { map: 'fr', title: '' }, rows });
        const cells = attrs(svg, /class="cq3-biv" data-cq3-biv="(\d)-(\d)"[^>]* fill="(#[0-9a-f]{6})"/g);
        assert.equal(cells.length, 9, '9 cases'); assert.equal(new Set(cells.map(c => c[3])).size, 9, '9 couleurs');
        cells.forEach(c => assert.equal(c[3], P3.BIV[Number(c[1])][Number(c[2])]));
        const fill = name => (svg.match(new RegExp(`fill="(#[0-9a-f]{6})"><title>${name} : `)) || [])[1];
        const A = { 19: 9, 15: 1, 87: 5, 73: 3 }, B = { 19: 0, 15: 1, 87: 5, 73: 3 }; // Paris : des décès seulement, ni naissance ni départ → hors des zones
        const ta = P3.terciles(Object.values(A)), tb = P3.terciles(Object.values(B)), cl = (v, t) => (v > t[1] ? 2 : v > t[0] ? 1 : 0);
        for (const [code, name] of [['19', 'Corrèze'], ['15', 'Cantal'], ['87', 'Haute-Vienne'], ['73', 'Savoie']]) assert.equal(fill(name), P3.BIV[cl(A[code], ta)][cl(B[code], tb)], name);
        assert.equal(fill('Corrèze'), P3.BIV[2][0], 'Corrèze : beaucoup de naissances, aucun départ → rouge');
        assert.equal(fill('Cantal'), P3.BIV[0][0], 'Cantal : peu des deux → gris clair');
        assert.match(svg, /↑ Naissances/); assert.match(svg, /→ Départs/);
        const pays = await draw('bivarmap', { o: { map: 'fr', zones: 'pays', a: 'births', b: 'deaths' }, rows }); assert.match(pays, /<title>France : Naissances 18 · Décès 9<\/title>/);
        assert.deepEqual([...P3.pick([{ who: 1, c: 'n', lon: 1, lat: 45 }, { who: 1, c: 'd', lon: 2, lat: 48 }, { who: 2, c: 'n', lon: 1, lat: 45 }, { who: 2, c: 'd', lon: 1, lat: 45 }], 'departures')].map(p => p.who), [1], 'départ : né ici, mort ailleurs');
    });

    await t('🔲 grille : 96 départements, 42 pays, un carré par place, couleur selon le nombre', async () => {
        const coords = o => Object.values(o).map(([c, r]) => `${c},${r}`);
        assert.equal(Object.keys(P3.GRID_DEP).length, 96); assert.equal(new Set(coords(P3.GRID_DEP)).size, 96, 'jamais deux départements au même endroit');
        const deps = GC.loaded('fr-departements') || await GC.load('fr-departements'); assert.equal(JSON.stringify(Object.keys(P3.GRID_DEP).sort()), JSON.stringify(deps.zones.filter(z => !z.outre).map(z => z.id).sort()), 'les 96 de la métropole');
        assert.equal(new Set(coords(P3.GRID_EU)).size, Object.keys(P3.GRID_EU).length);
        const w = await GC.load('monde-50m'); Object.keys(P3.GRID_EU).forEach(k => assert.ok(w.zones.some(z => z.id === k), k + ' dans le fond des pays'));
        // à peu près à sa place : le Nord en haut, les Pyrénées-Orientales en bas, le Finistère à gauche, le Bas-Rhin à droite
        assert.ok(P3.GRID_DEP['59'][1] < P3.GRID_DEP['66'][1] && P3.GRID_DEP['29'][0] < P3.GRID_DEP['67'][0]);
        const rows = [...Array(7)].map((_, i) => ev(TULLE, 1800, 'n', i + 1, { zone: '19' })).concat([ev(PARIS, 1800, 'n', 20)], [ev(place('Turin', 45.07, 7.687), 1800, 'n', 21)]);
        const svg = await draw('tilegrid', { o: { title: '' }, rows });
        assert.equal((svg.match(/class="cq3-tile"/g) || []).length, 96, '96 carrés');
        assert.match(svg, /data-cq3-tile="19" data-n="7"/); assert.match(svg, /data-cq3-tile="75" data-n="1"/); assert.match(svg, /data-cq3-tile="2A" data-n="0"/);
        assert.match(svg, /1 événement hors de France métropolitaine/);
        assert.doesNotMatch(svg, /data-geo-map/, 'une grille, pas un fond de carte');
        const eu = await draw('tilegrid', { o: { grid: 'pays' }, rows }); assert.equal((eu.match(/class="cq3-tile"/g) || []).length, Object.keys(P3.GRID_EU).length); assert.ok(Object.keys(P3.GRID_EU).length >= 40, 'les pays d’Europe');
        assert.match(eu, /data-cq3-tile="FR" data-n="8"/); assert.match(eu, /data-cq3-tile="IT" data-n="1"/);
        const s390 = await draw('tilegrid', { o: {}, rows }, 358); const xs = attrs(s390, /<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)"/g).map(m => Number(m[1]) + Number(m[2]));
        assert.ok(Math.max(...xs) <= 358 - 32 + .5, 'téléphone : la grille tient dans la largeur');
    });

    await t('🔲 grilles toutes faites : nombre de cases, jamais deux zones dans la même case, chaque code vient du fond de carte', async () => {
        const L = P3.LAYOUTS, want = { '': 96, reg: 18, pays: 42, us: 51, ca: 13, de: 16, it: 20, es: 19, uk: 4, ch: 26, be: 11 };
        for (const [k, n] of Object.entries(want)) assert.equal(Object.keys(L[k].sq).length, n, `${k || 'dep'} : ${n} cases`);
        assert.ok(Object.keys(L.world.sq).length >= 190, 'pays du monde : ' + Object.keys(L.world.sq).length);
        const metro = ['IDF', 'CVL', 'BFC', 'NOR', 'HDF', 'GES', 'PDL', 'BRE', 'NAQ', 'OCC', 'ARA', 'PAC', 'COR'], outre = ['GUA', 'MTQ', 'GUF', 'REU', 'MAY'];
        assert.deepEqual(Object.keys(L.reg.sq).filter(c => metro.includes(c)).length, 13, '13 régions de métropole');
        assert.ok(Math.min(...outre.map(c => L.reg.sq[c][1])) > Math.max(...metro.map(c => L.reg.sq[c][1])) + 1, 'l’outre-mer à part, plus bas, une rangée vide entre deux');
        for (const [k, lay] of Object.entries(L)) {
            for (const g of [lay.sq, lay.hex].filter(Boolean)) { const cells = Object.values(g).map(String); assert.equal(new Set(cells).size, cells.length, `${k} : une zone par case`); assert.ok(Object.values(g).every(([c, r]) => Number.isInteger(c) && Number.isInteger(r) && c >= 0 && r >= 0), k); }
            if (lay.hex) assert.equal(JSON.stringify(Object.keys(lay.hex).sort()), JSON.stringify(Object.keys(lay.sq).sort()), `${k} : mêmes zones en alvéoles`);
            const base = GC.loaded(lay.base) || await GC.load(lay.base), codes = new Set(base.zones.map(z => (lay.key ? z.id : P3.codeIn(lay, z.id))).filter(Boolean));
            const lost = Object.keys(lay.sq).filter(c => !codes.has(c)); assert.deepEqual(lost, [], `${k || 'dep'} : chaque case a sa zone sur le fond ${lay.base}`);
        }
        assert.ok(['us', '', 'pays', 'world'].every(k => L[k].hex), 'alvéoles faites exprès : États-Unis, départements, Europe, monde');
    });

    await t('🔲 lieux rattachés : villes → États, régions, provinces, Länder, nations, cantons, pays', async () => {
        const cases = { us: [['Albany', 42.65, -73.75, 'NY'], ['Boston', 42.36, -71.06, 'MA'], ['Chicago', 41.88, -87.63, 'IL'], ['Los Angeles', 34.05, -118.24, 'CA'], ['Honolulu', 21.3, -157.85, 'HI'], ['Anchorage', 61.2, -149.9, 'AK'], ['Washington', 38.9, -77.03, 'DC']],
            reg: [['Tulle', 45.27, 1.77, 'NAQ'], ['Paris', 48.857, 2.352, 'IDF'], ['Lyon', 45.76, 4.83, 'ARA'], ['Fort-de-France', 14.6, -61.07, 'MTQ']], ca: [['Québec', 46.81, -71.21, 'QC'], ['Toronto', 43.65, -79.38, 'ON']], de: [['Munich', 48.14, 11.58, 'BY'], ['Berlin', 52.52, 13.4, 'BE']],
            it: [['Rome', 41.9, 12.5, 'LAZ'], ['Milan', 45.46, 9.19, 'LOM']], es: [['Madrid', 40.42, -3.7, 'MD'], ['Barcelone', 41.39, 2.17, 'CT']], uk: [['Londres', 51.5, -0.12, 'ENG'], ['Édimbourg', 55.95, -3.19, 'SCT'], ['Cardiff', 51.48, -3.18, 'WLS'], ['Belfast', 54.6, -5.93, 'NIR']],
            ch: [['Genève', 46.2, 6.14, 'GE'], ['Zurich', 47.37, 8.54, 'ZH']], be: [['Liège', 50.63, 5.57, 'LIE'], ['Bruxelles', 50.85, 4.35, 'BRU']], world: [['Tokyo', 35.68, 139.7, 'JP'], ['Lima', -12.05, -77.04, 'PE'], ['Tulle', 45.27, 1.77, 'FR']] };
        for (const [k, list] of Object.entries(cases)) {
            const rows = list.map(([n, la, lo], i) => ev(place(n, la, lo), 1850, 'n', i + 1)).concat([ev(place('Sydney', -33.87, 151.2), 1850, 'n', 99)]);
            const svg = await draw('tilegrid', { o: { grid: k, title: '' }, rows });
            for (const [n, , , code] of list) assert.match(svg, new RegExp(`data-cq3-tile="${code}" data-n="[1-9]`), `${k} : ${n} → ${code}`);
            if (k !== 'world') assert.match(svg, /1 événement hors des zones de la grille/, k + ' : Sydney signalé hors de la grille');
            assert.equal((svg.match(/class="cq3-tile"/g) || []).length, Object.keys(P3.LAYOUTS[k].sq).length, k + ' : toutes les cases, même vides');
        }
    });

    await t('🔲 alvéoles : hexagones réguliers pointe en haut, une rangée sur deux décalée, voisins à égale distance ; note quand elles sont calculées', async () => {
        const svg = await draw('tilegrid', { o: { grid: 'us', shape: 'hex', title: '' }, rows: [] });
        assert.match(svg, /data-cq3-shape="hex"/); const s = Number(svg.match(/data-cq3-s="([\d.]+)"/)[1]);
        const H = attrs(svg, /<path class="cq3-hex" d="M([^"]+)Z"/g); assert.equal(H.length, 51, '51 alvéoles');
        const pts = H[0][1].split('L').map(p => p.split(',').map(Number)); assert.equal(pts.length, 6);
        const cx = pts.reduce((a, p) => a + p[0], 0) / 6, cy = pts.reduce((a, p) => a + p[1], 0) / 6, d = pts.map(p => Math.hypot(p[0] - cx, p[1] - cy));
        assert.ok(d.every(x => Math.abs(x - d[0]) < .05), 'régulier : ' + d.join(', ')); assert.ok(Math.abs(pts[0][0] - cx) < .05 && pts[0][1] < cy, 'pointe en haut');
        const at = code => { const m = svg.match(new RegExp(`data-cq3-tile="${code}" data-n="\\d+" data-c="(\\d+)" data-r="(\\d+)" data-x="([\\d.]+)" data-y="([\\d.]+)"`)); return m.slice(1).map(Number); };
        const [wc, wr, wx, wy] = at('WA'), [, , ix, iy] = at('ID'), [oc, or, ox, oy] = at('OR');
        assert.equal(wr % 2, 0); assert.equal(or, wr + 1); assert.equal(oc, wc);
        assert.ok(Math.abs(ix - wx - s) < .2 && Math.abs(iy - wy) < .2, 'voisin de droite : une largeur');
        assert.ok(Math.abs(ox - wx - s / 2) < .2, 'rangée impaire décalée d’une demi-alvéole'); assert.ok(Math.abs(Math.hypot(ox - wx, oy - wy) - s) < .2, 'voisin du dessous : même distance');
        assert.doesNotMatch(svg, /Alvéoles calculées depuis la grille de carrés/);
        const reg = await draw('tilegrid', { o: { grid: 'reg', shape: 'hex' }, rows: [] }); assert.match(reg, /Alvéoles calculées depuis la grille de carrés/); assert.equal((reg.match(/class="cq3-hex"/g) || []).length, 18);
        const sqr = await draw('tilegrid', { o: { grid: 'world' }, rows: [] }, 358); const xs = attrs(sqr, /data-x="([\d.]+)"/g).map(m => Number(m[1]));
        assert.ok(Math.max(...xs) < 358 - 32, 'téléphone : le monde tient dans la largeur');
    });

    await t('🌍 n’importe quel pays (213 fonds de régions) et les continents : une case par zone, sans partage, l’ordre des centres gardé', async () => {
        const rank = a => { const s2 = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), r = new Array(a.length); let i = 0; while (i < s2.length) { let j = i; while (j + 1 < s2.length && s2[j + 1][0] === s2[i][0]) j++; for (let k = i; k <= j; k++) r[s2[k][1]] = (i + j) / 2; i = j + 1; } return r; };
        const spearman = (a, b) => { const ra = rank(a), rb = rank(b), n = a.length, ma = ra.reduce((x, y) => x + y) / n, mb = rb.reduce((x, y) => x + y) / n; let u = 0, da = 0, db = 0; for (let i = 0; i < n; i++) { u += (ra[i] - ma) * (rb[i] - mb); da += (ra[i] - ma) ** 2; db += (rb[i] - mb) ** 2; } return u / Math.sqrt(da * db); };
        await GC.paysIndex(); const list = P3.countryChoices(); assert.ok(list.length >= 200, list.length + ' pays');
        assert.ok(list.every(([k]) => /^cc:[A-Z]{2}$/.test(k))); const names = list.map(x => x[1]); assert.deepEqual([...names], [...names].sort((a, b) => a.localeCompare(b, 'fr')), 'triés par nom'); assert.ok(names.includes('Brésil') && names.includes('Japon'));
        for (const c of ['BR', 'IN', 'JP', 'MX', 'AU', 'NG', 'CN', 'RU', 'PL', 'NL']) {
            const b = await GC.load('adm1-' + c), zones = b.zones.filter(z => !z.old), t0 = performance.now(), L = P3.autoLayout('cc:' + c), ms = performance.now() - t0;
            assert.ok(ms < 300, `${c} : ${ms.toFixed(0)} ms`);
            for (const [shape, g] of [['carrés', L.sq], ['alvéoles', L.hex]]) {
                assert.equal(Object.keys(g).length, zones.length, `${c} ${shape} : une case par zone`); assert.equal(new Set(Object.values(g).map(String)).size, zones.length, `${c} ${shape} : jamais deux zones dans la même case`);
                const keys = Object.keys(g), sx = spearman(keys.map(k => L.at[k][0]), keys.map(k => g[k][0])), sy = spearman(keys.map(k => L.at[k][1]), keys.map(k => g[k][1]));
                assert.ok(sx >= .8 && sy >= .8, `${c} ${shape} : ordre gardé (x ${sx.toFixed(2)}, y ${sy.toFixed(2)})`);
            }
            assert.ok(zones.every(z => L.ids[z.id]), c + ' : chaque zone a son code');
        }
        assert.equal(P3.autoLayout('cc:BR'), P3.autoLayout('cc:BR'), 'gardé en mémoire'); assert.equal(P3.autoLayout('cc:ZZ')?.pending, 'adm1-ZZ'); assert.equal(P3.autoLayout('xx'), null);
        await GC.load('monde-50m');
        for (const [k, min] of [['AF', 50], ['AS', 40], ['AM', 30], ['OC', 10], ['ME', 15]]) { const L = P3.autoLayout('ct:' + k), n = Object.keys(L.sq).length; assert.ok(n >= min, `${k} : ${n}`); assert.equal(new Set(Object.values(L.sq).map(String)).size, n); }
        assert.ok(P3.autoLayout('ct:ME').sq.IL && P3.autoLayout('ct:AM').sq.BR && P3.autoLayout('ct:AM').sq.CA && !P3.autoLayout('ct:AF').sq.FR);
        // les lieux : point dans le polygone du même fichier
        const rows = [ev(place('São Paulo', -23.55, -46.63), 1900, 'n', 1), ev(place('Mumbai', 19.08, 72.88), 1900, 'n', 2), ev(place('Osaka', 34.69, 135.5), 1900, 'n', 3), ev(place('Lagos', 6.45, 3.4), 1900, 'n', 4)];
        const br = await draw('tilegrid', { o: { grid: 'cc:BR', title: '' }, rows }); assert.match(br, /data-cq3-tile="SP" data-n="1"/); assert.equal((br.match(/class="cq3-tile"/g) || []).length, 27); assert.match(br, /3 événements hors des zones de la grille/);
        assert.match(await draw('tilegrid', { o: { grid: 'cc:IN' }, rows }), /data-cq3-tile="MH" data-n="1"/);
        assert.match(await draw('tilegrid', { o: { grid: 'cc:JP' }, rows }), /data-n="1"[^>]*><rect[^>]*><title>[^<]*Osaka[^<]*: 1<\/title>/, 'Osaka → la préfecture d’Osaka');
        const hx = await draw('tilegrid', { o: { grid: 'cc:NG', shape: 'hex' }, rows }); assert.equal((hx.match(/class="cq3-hex"/g) || []).length, 37); assert.doesNotMatch(hx, /Alvéoles calculées depuis la grille de carrés/);
        assert.match(await draw('tilegrid', { o: { grid: 'ct:AF' }, rows }), /data-cq3-tile="NG" data-n="1"/);
        const opt = R.KINDS.tilegrid.options.find(o => o.k === 'grid'), groups = opt.groups({}); assert.ok(opt.search, 'menu « Zones » avec recherche');
        assert.ok(groups.some(g => g[1].length >= 200 && g[1].every(([k]) => k.startsWith('cc:'))), '« Un autre pays… »'); assert.ok(groups.some(g => g[1].some(([k]) => k === 'ct:ME')), 'continents');
        assert.ok(P3.cleanGrid({ cells: [{ code: 'SP', c: 0, r: 0, ref: { t: 'zone', base: 'adm1-BR', id: 'BR-SP' } }] }).cells[0].ref, 'une grille à moi peut viser le fond d’un pays');
    });

    await t('🔲 ma propre grille : lue et nettoyée, enregistrée, rattachée (zone, département, lieu), gardée avec le dessin', async () => {
        const TRAP = '<img src=x onerror=alert(1)>';
        const g = P3.cleanGrid({ id: 'abc123', name: TRAP, shape: 'hex', cells: [
            { code: 'COR', label: 'Corrèze', c: 0, r: 0, ref: { t: 'zone', base: 'fr-departements', id: '19' } },
            { code: 'IT', label: 'Italie', c: 1, r: 0, ref: { t: 'zone', base: 'monde-50m', id: 'IT' } },
            { code: 'PAR', label: 'Paris', c: 0, r: 1, ref: { t: 'place', id: 7, name: 'Paris' } },
            { code: 'X', c: 0, r: 0, ref: { t: 'zone', base: 'monde-50m', id: 'FR' } }, // même case : laissée
            { code: 'BAD', c: 3, r: 3, ref: { t: 'zone', base: '../../etc', id: 'x' } }, { code: '', c: 4, r: 4 }, null] });
        assert.equal(g.cells.length, 4, 'doublon de case et case sans code laissés'); assert.equal(g.cells[3].ref, null, 'fond inconnu refusé'); assert.equal(g.shape, 'hex');
        assert.ok(P3.writeGrids([g])); assert.equal(P3.readGrids()[0].name, TRAP);
        assert.ok(STORE.has(P3.GKEY) && P3.GKEY === 'genealogie-diagram-grilles');
        const rows = [ev(TULLE, 1800, 'n', 1, { zone: '19' }), ev(TULLE, 1801, 'n', 2), ev(place('Rome', 41.9, 12.5), 1802, 'n', 3), ev('Paris', 1803, 'n', 4, { plc: 7 }), ev(LIMOGES, 1804, 'n', 5)];
        const svg = await draw('tilegrid', { o: { grid: 'my:abc123', title: TRAP }, rows, places: { paris: { lat: 48.857, lon: 2.352 } } });
        assert.match(svg, /data-cq3-shape="hex"/, 'la forme de ma grille'); assert.match(svg, /data-cq3-tile="COR" data-n="2"/); assert.match(svg, /data-cq3-tile="IT" data-n="1"/); assert.match(svg, /data-cq3-tile="PAR" data-n="1"/);
        assert.match(svg, /1 événement hors des zones de ma grille/); assert.doesNotMatch(svg, /<img/);
        const sq = await draw('tilegrid', { o: { grid: 'my:abc123', shape: 'square' }, rows }); assert.match(sq, /data-cq3-shape="square"/);
        const s = await R.KINDS.tilegrid.resolve({ kind: 'tilegrid', o: { grid: 'my:abc123' }, rows }); assert.equal(s.grille.id, 'abc123', 'gardée avec le dessin (export)');
        STORE.delete(P3.GKEY); assert.match(R.svg(s, 900), /data-cq3-tile="COR" data-n="2"/, 'redessinée sans les réglages, depuis le dessin');
        assert.match(R.svg({ kind: 'tilegrid', o: { grid: 'my:zzz' }, rows }, 900), /Cette grille n’existe plus/);
        const choices = R.KINDS.tilegrid.options.find(o => o.k === 'grid'); P3.writeGrids([g]); const gr = choices.groups({}), mine = gr[gr.length - 1]; assert.equal(gr.length, 4); assert.deepEqual([...mine[1][0]], ['my:abc123', TRAP]);
        assert.ok(src('api.php').includes("'genealogie-diagram-grilles'") && src('assets/js/app.js').includes("'genealogie-diagram-grilles'"), 'dans SITE_DEFAULT_KEYS (api.php et app.js)');
        STORE.clear();
    });

    await t('le 🗺 fond de ⚙️ Personnaliser vaut pour les cinq cartes géographiques (drawBase)', async () => {
        for (const k of KINDS.filter(x => x !== 'tilegrid')) {
            const s = R.KINDS[k].sample(); const svg = await draw(k, { ...s, o: { ...s.o, mapBg: 'none' } });
            assert.match(svg, /data-map-bg="none"/, k);
            const c = await draw(k, { ...s, o: { ...s.o, mapBg: 'color', mapBgColor: '#123456' } }); assert.match(c, /data-map-bg="color"[^>]*>[^]*?fill="#123456"/, k);
        }
    });

    await t('textes piégés échappés (lieu, personne, titre)', async () => {
        const TRAP = '<img src=x onerror=alert(1)>"&\'';
        const rows = [ev(`${TRAP} 45.27, 1.77`, 1800, 'n', 1), ev(`${TRAP} 45.27, 1.77`, 1900, 'n', 2), ev(TULLE, 1850, 'd', 1, { name: TRAP })];
        for (const k of KINDS) { const svg = await draw(k, { o: { map: 'fr', title: TRAP, subtitle: TRAP, source: TRAP }, rows }); assert.doesNotMatch(svg, /<img/, k); assert.ok(svg.includes('&lt;img'), k + ' : le texte est là, échappé'); }
    });

    await t('les textes visibles sont traduits (en, es, de, it, pt, pl, nl) ; le fichier de langue a ses 8 colonnes', () => {
        const X = require('../scripts/i18n-extract.js'), f = path.join(appRoot, 'assets/js/heritage-diagram-cartes-plus3.js');
        const tsv = src('assets/i18n/src/diagramme-cartes-plus3.tsv').split('\n'); assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        tsv.slice(1).filter(l => l.trim() && !l.startsWith('#')).forEach(l => assert.equal(l.split(' ¦ ').length, 8, l));
        const LEAD = /^[\s\p{Extended_Pictographic}\p{So}\p{Sm}️‍⃣·•]+/u, TRAIL = /[\s…:▾▸→↗]+$/u;
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) {
            const dict = X.loadDict(l), miss = [];
            const has = s => { if (dict[s] != null) return true; const lead = (s.match(LEAD) || [''])[0], rest = s.slice(lead.length), trail = (rest.match(TRAIL) || [''])[0], core = rest.slice(0, rest.length - trail.length); return dict[rest] != null || dict[core] != null || dict[lead + core] != null; };
            X.tCalls(f).forEach(x => { if (!/^[a-z_0-9.]+$/.test(x.text) && dict[x.text] == null) miss.push(`${x.line} ${x.text}`); });
            X.textsOfFile(f).forEach(x => { if (!has(x.text)) miss.push(`${x.line} « ${x.text} »`); });
            for (const w of ['petite carte', 'événement', 'lieu', 'zone']) if (dict[w]?.one == null) miss.push('=' + w);
            assert.deepEqual(miss, [], l);
        }
    });
};

/* ═════ 2 et 3. Serveur et navigateur ═════ */
const SECRET = /Claire|informaticien|Notaire secret|Paul DURAND/;
const serverPart = async () => {
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : serveur et navigateur sautés'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-cartes-plus3-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' });
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude,admin2_code,admin4_code) VALUES
 (1,'Naves','Corrèze','France',45.3118,1.7521,'19','19146'),(2,'Tulle','Corrèze','France',45.2694,1.7680,'19','19272'),(3,'Aurillac','Cantal','France',44.926,2.441,'15','15014'),
 (4,'Limoges','Haute-Vienne','France',45.833,1.262,'87','87085'),(5,'Paris','Paris','France',48.857,2.352,'75','75056'),(6,'Brive-la-Gaillarde','Corrèze','France',45.159,1.533,'19','19031')");
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private,occupation) VALUES(?,?,?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?,?)');
$fam = ['MAZAUD', 'LACOMBE', 'DURAND']; $first = ['Jean', 'Marie', 'Pierre', 'Anne', 'Antoine', 'Jeanne'];
for ($i = 1; $i <= 40; $i++) {
    $ins->execute([$i, $first[$i % 6], $fam[$i % 3], $i % 2 ? 'male' : 'female', 'deceased', $i === 1 ? 1 : 0, 0, '']);
    $by = 1700 + $i * 5; $bp = [1, 2, 3, 4, 6][$i % 5]; $dp = $i % 4 === 0 ? 5 : $bp;
    $ev->execute(['person', $i, null, $t('BIRT'), (string) $by, $by, $bp]);
    $ev->execute(['person', $i, null, $t('DEAT'), (string) ($by + 60), $by + 60, $dp]);
}
// une vivante et une fiche confidentielle : jamais sur une carte
$ins->execute([90, 'Claire', 'MAZAUD', 'female', 'living', 0, 0, 'informaticien']); $ev->execute(['person', 90, null, $t('BIRT'), '1990', 1990, 5]);
$ins->execute([91, 'Paul', 'DURAND', 'male', 'deceased', 0, 1, 'Notaire secret']); $ev->execute(['person', 91, null, $t('BIRT'), '1850', 1850, 5]);
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env: envFor(dir) });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(dir), stdio: 'ignore' });
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        let cookie = ''; await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r.text(); });
        const get = async q => (await fetch(`${base}api.php?action=cartes_plus2&${new URLSearchParams(q)}`, { headers: { Cookie: cookie } })).json();
        await t('serveur : les événements de la base, jamais un vivant ni une fiche confidentielle', async () => {
            const all = await get({ what: 'areas', group: 'century', ev: 'births,marriages,deaths,residences' });
            assert.ok(all.rows.length >= 80, 'des événements : ' + all.rows.length);
            assert.ok(!all.rows.some(r => r[0] === 90 || r[0] === 91), 'ni Claire (vivante) ni Paul (confidentiel)');
            assert.doesNotMatch(JSON.stringify(all), SECRET);
            assert.equal(all.places[2][1], '19', 'le département de chaque lieu');
            const anc = await get({ what: 'areas', group: 'gen', gens: 8, root: 1 }); assert.ok(Array.isArray(anc.rows));
        });
        await browserPart(base);
    } finally { proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
};

async function browserPart(base) {
    let chromium = null; try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const browser = await chromium.launch();
    const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); } };
    const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open], .h-dg-gallery').forEach(d => { if (d.close) try { d.close(); } catch (_) {} d.remove(); }));
    try {
        for (const [label, opts] of [['1440 px', { viewport: { width: 1440, height: 900 } }], ['390 px', { viewport: { width: 390, height: 844 } }], ['sombre', { viewport: { width: 1280, height: 860 }, colorScheme: 'dark' }]]) {
            const ctx = await browser.newContext({ ...opts, acceptDownloads: true }), p = await ctx.newPage(), tag = label.replace(/\W+/g, '');
            const errors = [];
            p.on('pageerror', e => errors.push(e.message));
            p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
            const outside = [];
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { outside.push(r.request().url()); r.abort(); }); // rien d'Internet
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramCartesPlus3 && window.LCNDA_EXT?.diagramsInternals, null, { timeout: 30000 });
            if (label === 'sombre') await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const noSide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté');

            await t(`navigateur : les six cartes dans la galerie « Nouveau diagramme → Cartes » (${label})`, async () => {
                await closeAll(p); p.evaluate(() => { window.__pick = window.LCNDA_EXT.diagramsInternals.chooseType({}); });
                await p.waitForSelector('dialog.h-dg-gallery .h-dg-tile');
                await p.waitForSelector('.h-dg-gallery[data-dg-ready]', { state: 'attached', timeout: 30000 }); // ⚡ toutes les vignettes dessinées (elles arrivent après l’ouverture : heritage-diagrams.js)
                const found = await p.evaluate(kinds => { const R = window.LCNDA_EXT.diagramRender, out = {};
                    const sec = [...document.querySelectorAll('dialog.h-dg-gallery h4')].find(h => h.textContent.trim() === 'Cartes' || h.textContent.trim() === window.LCNDA_I18N?.t?.('Cartes'));
                    const tiles = sec ? [...sec.nextElementSibling.querySelectorAll('.h-dg-tile')] : [...document.querySelectorAll('dialog.h-dg-gallery .h-dg-tile')];
                    kinds.forEach(k => { const lab = window.LCNDA_I18N ? window.LCNDA_I18N.t(R.KINDS[k].label) : R.KINDS[k].label; const tile = tiles.find(x => x.textContent.includes(lab)); out[k] = tile ? !!tile.querySelector('.h-dg-mini svg') : null; });
                    return { out, inSection: !!sec }; }, KINDS);
                assert.ok(found.inSection, 'le groupe « Cartes »');
                for (const k of KINDS) assert.equal(found.out[k], true, k + ' : une tuile avec sa vignette');
                await noSide(); await shot(p, `galerie-${tag}`);
                await p.click('dialog.h-dg-gallery [data-close]');
            });
            for (const k of KINDS) {
                await t(`navigateur : ${k} — exemple, « Depuis l’app », sans vivant (${label})`, async () => {
                    await closeAll(p); await p.evaluate(kind => window.LCNDA_EXT.openDiagramEditor(null, { kind }), k);
                    const ready = k === 'tilegrid' ? '.cq3-grid' : '[data-geo-map]';
                    await p.waitForSelector(`dialog.h-dg-dlg[open] [data-dg-preview] svg ${ready}, .h-dg-dlg [data-dg-preview] svg ${ready}`, { timeout: 20000 });
                    if (k === 'ratemap') await p.waitForSelector('[data-dg-preview] svg [data-cq3-census]', { state: 'attached', timeout: 15000 });
                    await p.click('[data-dg-tab="app"]'); await p.waitForSelector('[data-cq-go]');
                    const dgg = await p.$$eval('[data-dgg] option', x => x.filter(o => !o.disabled).map(o => o.textContent));
                    assert.ok(dgg.length >= 3, `« Graphique » : « Sur mesure » et au moins deux points de départ (${dgg.join(' | ')})`);
                    assert.ok(await p.evaluate(kind => window.LCNDA_EXT.diagramGraphique?.PANELS?.[kind]?.length >= 2, k), 'rangés dans ext.diagramGraphique.PANELS');
                    await p.click('[data-cq-go]');
                    // le panneau est redessiné quand les données arrivent : le message, ou plus de panneau (comme pour les cartes de la vague 2)
                    await p.waitForFunction(() => !document.querySelector('[data-cq-msg]') || /✓|⚠️/.test(document.querySelector('[data-cq-msg]').textContent), null, { timeout: 15000 });
                    const msg = await p.evaluate(() => document.querySelector('[data-cq-msg]')?.textContent || '✓ onglet Données'); assert.match(msg, /^✓/, msg);
                    const expect = { beforeafter: /data-cq3-panel="1"/, smallmaps: /data-cq3-panel="1"/, spikemap: /class="cq3-spike"/, ratemap: /Corrèze \(19\) : [\d,]+ pour 1 000 habitants/, bivarmap: /data-cq3-biv="2-2"/, tilegrid: /data-cq3-tile="19" data-n="[1-9]/ }[k];
                    await p.waitForFunction(re => new RegExp(re).test(document.querySelector('[data-dg-preview]')?.innerHTML || ''), expect.source, { timeout: 15000 });
                    const svg = await p.$eval('[data-dg-preview]', e => e.innerHTML); assert.doesNotMatch(svg, SECRET, 'ni vivant ni fiche confidentielle');
                    assert.doesNotMatch(svg, /Dessin impossible/);
                    await noSide(); await shot(p, `${k}-${tag}`);
                    await p.click('[data-dg-tab="opts"]'); await p.waitForSelector('[data-opt]'); await noSide();
                    await closeAll(p);
                });
            }
            await t(`navigateur : export SVG (fichier) et les six dessins sont des SVG valides qui s’ouvrent comme une image (${label})`, async () => {
                const bad = await p.evaluate(async kinds => { const R = window.LCNDA_EXT.diagramRender, out = [];
                    for (const k of kinds) { const s0 = R.KINDS[k].sample(); for (const o of [{}, { draw: 'deps' }, { by: 'gen' }, { zones: 'pays' }, { grid: 'pays' }, { what: 'departures' }]) {
                        const svg = R.svg(await R.KINDS[k].resolve({ kind: k, ...s0, o: { ...s0.o, ...o } }), 900);
                        if (/Chargement|data-geo-wait|data-cq3-popwait/.test(svg)) out.push(k + ' : pas chargé');
                        if (new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror')) out.push(k + JSON.stringify(o) + ' : XML');
                        if (!await new Promise(ok => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); })) out.push(k + ' : image'); } }
                    return out; }, KINDS);
                assert.deepEqual(bad, []);
                const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(async () => { const I = window.LCNDA_EXT.diagramsInternals, R = window.LCNDA_EXT.diagramRender; await I.exportAs('svg', 'Pour mille', { kind: 'ratemap', ...R.KINDS.ratemap.sample() }); })]);
                const txt = fs.readFileSync(await dl.path(), 'utf8'); assert.match(txt, /data-cq3-census="\d{4}"/); assert.match(txt, /pas de chiffre de population/); assert.match(txt, /↗/);
                const [png] = await Promise.all([p.waitForEvent('download'), p.evaluate(async () => { const I = window.LCNDA_EXT.diagramsInternals, R = window.LCNDA_EXT.diagramRender; await I.exportAs('png', 'Grille', { kind: 'tilegrid', ...R.KINDS.tilegrid.sample() }); })]);
                const buf = fs.readFileSync(await png.path()); assert.equal(buf.slice(1, 4).toString(), 'PNG');
            });
            if (label === '1440 px') await t('navigateur : mode consultation — les cartes se lisent, rien ne s’écrit', async () => {
                await p.evaluate(() => document.body.classList.add('is-kiosk'));
                const posts = []; const onReq = r => { if (r.method() === 'POST' && /api\.php/.test(r.url()) && !/access_note|kiosk|client_log/.test(r.url() + (r.postData() || ''))) posts.push(r.url()); }; p.on('request', onReq);
                await closeAll(p); await p.evaluate(() => window.LCNDA_EXT.openDiagramEditor(null, { kind: 'bivarmap' }));
                await p.waitForSelector('[data-dg-preview] svg [data-cq3-biv]', { timeout: 20000 });
                await p.click('[data-dg-tab="app"]'); await p.click('[data-cq-go]');
                await p.waitForFunction(() => !document.querySelector('[data-cq-msg]') || /✓|⚠️/.test(document.querySelector('[data-cq-msg]').textContent), null, { timeout: 15000 });
                await p.waitForTimeout(300); p.off('request', onReq);
                assert.deepEqual(posts, [], 'aucune écriture'); await closeAll(p);
                await p.evaluate(() => document.body.classList.remove('is-kiosk'));
            });
            await t(`navigateur : ✏️ ma propre grille — chercher, poser (flèches, glisser), enregistrer, utiliser, rouvrir, dupliquer, supprimer et ↶ Annuler, exporter, importer, consultation (${label})`, async () => {
                const grids = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('genealogie-diagram-grilles') || '{"grids":[]}').grids; } catch (_) { return []; } });
                await closeAll(p); await p.evaluate(() => { try { localStorage.removeItem('genealogie-diagram-grilles'); } catch (_) {} });
                await p.evaluate(() => window.LCNDA_EXT.openDiagramEditor(null, { kind: 'tilegrid' }));
                await p.waitForSelector('[data-dg-preview] svg .cq3-grid', { state: 'attached', timeout: 20000 });
                await p.click('[data-dg-tab="app"]'); await p.click('[data-cq-go]');
                await p.waitForFunction(() => /data-cq3-tile="19" data-n="[1-9]/.test(document.querySelector('[data-dg-preview]')?.innerHTML || ''), null, { timeout: 15000 });
                await p.click('[data-cq3g-open]'); await p.waitForSelector('dialog.cq3g-dlg[open]');
                await noSide(); assert.ok(await p.$eval('dialog.cq3g-dlg', d => d.scrollWidth <= d.clientWidth + 1), 'la fenêtre tient dans la largeur');
                if (label !== '1440 px') { await shot(p, `grille-editeur-${tag}`); await p.click('[data-cq3g-close]'); await closeAll(p); return; }
                await p.fill('[data-cq3g-name]', 'Ma Corrèze');
                const add = async (src, q, text) => { await p.selectOption('[data-cq3g-src]', src); await p.fill('[data-cq3g-q]', q);
                    const b = p.locator('[data-cq3g-add]', { hasText: text }).first(); await b.waitFor({ timeout: 10000 }); await b.click(); };
                await add('fr-departements', 'Corr', 'Corrèze'); await add('monde-50m', 'Ital', 'Italie'); await add('place', 'Tull', 'Tulle');
                assert.equal(await p.$$eval('[data-cq3g-cell]', x => x.length), 3);
                const where = i => p.$eval(`[data-cq3g-cell="${i}"]`, e => e.getAttribute('aria-label'));
                await p.focus('[data-cq3g-cell="0"]'); for (const k of ['ArrowDown', 'ArrowDown', 'ArrowRight']) await p.keyboard.press(k);
                assert.match(await where(0), /colonne 2, ligne 3/, 'bougé aux flèches');
                await p.$eval('[data-cq3g-board]', e => e.scrollIntoView({block: 'center'})); // la grille entière à l'écran, comme à la main : la barre des boutons, en bas, cachait l'arrivée
                await p.dragAndDrop('[data-cq3g-cell="1"]', '[data-cq3g-slot="5,1"]'); assert.match(await where(1), /colonne 6, ligne 2/, 'glissé-déposé');
                await p.click('[data-cq3g-cell="0"]'); await p.fill('[data-cq3g-code]', 'CZE');
                await p.selectOption('[data-cq3g-shape]', 'hex'); assert.ok(await p.$('[data-cq3g-board].cq3g-hex'), 'alvéoles');
                await p.click('[data-cq3g-save]');
                let G = await grids(); assert.equal(G.length, 1); assert.equal(G[0].name, 'Ma Corrèze'); assert.equal(G[0].shape, 'hex');
                const cze = G[0].cells.find(x => x.code === 'CZE'); assert.deepEqual([cze.c, cze.r, cze.ref.base, cze.ref.id], [1, 2, 'fr-departements', '19']);
                assert.ok(G[0].cells.some(x => x.ref?.t === 'place' && x.ref.id === 2), 'une ville de la base, par son numéro');
                await shot(p, `grille-editeur-${tag}`);
                await p.click('[data-cq3g-use]'); await p.waitForSelector('dialog.cq3g-dlg', { state: 'detached' });
                await p.waitForFunction(() => { const h = document.querySelector('[data-dg-preview]')?.innerHTML || ''; return /data-cq3-grid="my:/.test(h) && /data-cq3-shape="hex"/.test(h) && /data-cq3-tile="CZE" data-n="[1-9]/.test(h) && /data-cq3-tile="TUL" data-n="[1-9]/.test(h); }, null, { timeout: 15000 });
                const tm = await p.evaluate(async () => { const P = window.LCNDA_EXT.diagramCartesPlus3, GC = window.LCNDA_EXT.diagramCartes, out = {};
                    for (const c of ['BR', 'IN', 'JP', 'MX', 'AU', 'NG', 'CN', 'RU', 'PL', 'NL', 'GB']) { await GC.load('adm1-' + c); const t0 = performance.now(); const L = P.autoLayout('cc:' + c); void L.hex; out[c] = performance.now() - t0; } return out; });
                for (const [c, ms] of Object.entries(tm)) assert.ok(ms < 300, `${c} : ${ms.toFixed(0)} ms dans le navigateur (carrés et alvéoles)`);
                await p.click('[data-dg-tab="opts"]'); await p.waitForSelector('[data-opt="grid"]');
                assert.ok(await p.$eval('[data-opt="grid"]', s => [...s.querySelectorAll('optgroup')].some(g => [...g.querySelectorAll('option')].some(o => o.value.startsWith('my:') && o.textContent === 'Ma Corrèze'))), '« Mes grilles » dans « Zones »');
                assert.ok(await p.$eval('[data-opt="grid"]', s2 => [...s2.options].filter(o => o.value.startsWith('cc:')).length) >= 200, '« Zones » : ≥ 200 pays'); assert.ok(await p.$('[data-opt-filter="grid"]'), 'avec une case pour chercher');
                // rouvrir : la même grille, à la même place
                await p.click('[data-cq3g-open]'); await p.waitForSelector('dialog.cq3g-dlg[open]');
                assert.equal(await p.inputValue('[data-cq3g-name]'), 'Ma Corrèze'); assert.match(await p.$eval('[data-cq3g-cell="0"]', e => e.textContent + ' ' + e.getAttribute('aria-label')), /CZE[^]*colonne 2, ligne 3/);
                await p.click('[data-cq3g-dup]'); G = await grids(); assert.equal(G.length, 2); assert.match(await p.inputValue('[data-cq3g-name]'), /Ma Corrèze \(copie\)/);
                await p.click('[data-cq3g-del]'); assert.equal((await grids()).length, 1, 'supprimée');
                await p.locator('.ui-toast-btn', { hasText: 'Annuler' }).last().click(); await p.waitForFunction(() => JSON.parse(localStorage.getItem('genealogie-diagram-grilles')).grids.length === 2, null, { timeout: 5000 });
                const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-cq3g-export]')]); const file = await dl.path(), J = JSON.parse(fs.readFileSync(file, 'utf8'));
                assert.equal(J.lcnda, 'grille'); assert.equal(J.grid.cells.length, 3);
                await p.setInputFiles('[data-cq3g-file]', file); await p.waitForFunction(() => JSON.parse(localStorage.getItem('genealogie-diagram-grilles')).grids.length === 3, null, { timeout: 5000 });
                G = await grids(); assert.equal(new Set(G.map(g => g.id)).size, 3, 'importée sous un nouveau numéro'); let n0 = G.length;
                // à partir d'une grille calculée (Brésil) : copiée, rattachée au fond du pays
                await p.selectOption('[data-cq3g-from]', 'cc:BR'); await p.click('[data-cq3g-copy]');
                await p.waitForFunction(() => document.querySelectorAll('[data-cq3g-cell]').length === 27, null, { timeout: 10000 });
                await p.click('[data-cq3g-save]'); G = await grids(); const br = G.find(g => g.cells.length === 27); assert.ok(br, 'enregistrée');
                assert.ok(br.cells.every(x => x.ref?.base === 'adm1-BR' && /^BR-/.test(x.ref.id)), 'chaque case rattachée à sa zone'); assert.ok(br.cells.some(x => x.code === 'SP'));
                assert.ok(await p.$$eval('[data-cq3g-from] option', os => os.filter(o => o.value.startsWith('cc:')).length) >= 200, '« à partir de » : tous les pays');
                await p.click('[data-cq3g-close]'); await p.waitForSelector('dialog.cq3g-dlg', { state: 'detached' }); await closeAll(p);
                // consultation : on voit et on utilise, on ne change rien
                await p.evaluate(() => document.body.classList.add('is-kiosk'));
                await p.evaluate(() => window.LCNDA_EXT.diagramCartesPlus3.openGridEditor({ api: { set: o => { window.__used = o; } } })); await p.waitForSelector('dialog.cq3g-dlg[open]');
                for (const q of ['[data-cq3g-save]', '[data-cq3g-name]', '[data-cq3g-new]', '[data-cq3g-del]', '[data-cq3g-import]', '[data-cq3g-shape]']) assert.equal(await p.$eval(q, e => e.disabled), true, q + ' : désactivé');
                assert.equal(await p.$eval('[data-cq3g-q]', e => e.closest('.cq3g-row').hidden), true, 'pas de recherche');
                const before = await where(0); await p.focus('[data-cq3g-cell="0"]'); await p.keyboard.press('ArrowRight'); assert.equal(await where(0), before, 'rien ne bouge');
                await p.click('[data-cq3g-use]'); assert.match(String(await p.evaluate(() => window.__used?.grid)), /^my:/, 'utilisable');
                assert.equal((await grids()).length, 4, 'rien d’écrit');
                await p.evaluate(() => document.body.classList.remove('is-kiosk')); await closeAll(p);
            });
            await t(`navigateur : aucune erreur JavaScript, rien demandé à Internet par ces cartes (${label})`, () => { assert.deepEqual(errors, []); assert.deepEqual(outside.filter(u => /insee|tn2-sgf/.test(u)), []); });
            await ctx.close();
        }
    } finally { await browser.close(); }
}

(async () => {
    await sandbox();
    if (!process.env.CQ3_SANDBOX_ONLY) try { await serverPart(); } catch (e) { failed++; console.error('✗ serveur / navigateur\n ', e && e.stack || e); }
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ 🗺️ Cartes en plus, vague 3 : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
