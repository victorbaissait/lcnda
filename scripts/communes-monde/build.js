#!/usr/bin/env node
'use strict';
/**
 * 🏘 Communes du monde : fabrique le pack d'UN pays (niveau local : communes, Gemeinden, comuni, municipios…), installé à la demande
 * dans l'app (lib/grands_packs.php, lot « w » ; écran : assets/js/heritage-communes-monde.js).
 *
 *   NODE_PATH=…/node_modules node scripts/communes-monde/build.js <CC> <dossier des sources> <dossier de sortie>
 *
 * Modules npm (NODE_PATH) : topojson-server, topojson-simplify, topojson-client 3.x (ISC). Sources : <sources>/<CC>/, rangées par
 * scripts/communes-monde/sources.sh :
 *   - osm.geojsonseq + osm-meta.json : polygones des limites OpenStreetMap (osmium export) ; ODbL 1.0, « © les contributeurs
 *     d'OpenStreetMap » ; on garde les niveaux (admin_level) et le code officiel décrits dans pays.json (une limite sans code
 *     valable n'est pas une commune : district, région…) ; un même code à plusieurs niveaux (ville-arrondissement) : gardé une fois ;
 *   - gb.geojson + gb-meta.json : geoBoundaries gbOpen ; la licence du jeu (boundaryLicense) doit être dans la liste OUVERTES
 *     ci-dessous, sinon le script s'ARRÊTE (rien n'est fabriqué : lien seulement).
 * Le département, la province, l'État de chaque commune (pour départager les homonymes) : le fond des régions déjà livré avec l'app
 * (assets/data/geo/pays/adm1-<CC>.json.gz, Natural Earth, domaine public), par un point sûr de la commune.
 * Sortie, dans <dossier de sortie> :
 *   tw-communes_<cc>.json.gz (ou, pour un pays découpé « split » : tw-communes_<cc>_<région>.json.gz, un par région, même id) : {v, id: "w-<CC>-communes", cc, name, word, codes, attr, licence, licence_url, source, url, built, pfx,
 *     parentBase: "adm1-<CC>", country, view, bbox, rows: [] (les communes sont dans topo), units: N, topo} — le même TopoJSON que les autres fonds
 *     des communes (heritage-diagram-cartes.js) : chaque commune i (code), n (nom), a (autres noms), p (région), l (étiquette) ;
 *   telech-w-manifest.json : le sommaire de la version GitHub « telech-w-communes » (complété : les autres pays gardent leur ligne) ;
 *   communes-monde.json : le petit index des pays (copié par l'atelier dans assets/data/geo/communes-monde.json).
 * Tracés seulement simplifiés (topojson-simplify, limites partagées gardées) et quantifiés ; aucun tracé n'est dessiné à la main.
 */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const readline = require('node:readline');

const ROOT = path.resolve(__dirname, '..', '..');
const CONF = JSON.parse(fs.readFileSync(path.join(__dirname, 'pays.json'), 'utf8'));
const {OUVERTES} = require('./licences.js'); // les licences ouvertes acceptées (texte exact de geoBoundaries → mention courte et adresse)
const GB_URL = 'https://www.geoboundaries.org/';
const OSM = {attr: 'Fond : © contributeurs OpenStreetMap (ODbL)', licence: 'ODbL 1.0 — © les contributeurs d’OpenStreetMap', licence_url: 'https://www.openstreetmap.org/copyright'};
const ALT_TAGS = ['name:fr', 'name:en', 'name:de', 'name:it', 'name:es', 'name:pt', 'name:pl', 'name:nl', 'official_name', 'short_name', 'alt_name', 'old_name', 'loc_name'];

const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’'`]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
const r3 = v => Math.round(v * 1000) / 1000;
const polysOf = g => !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
const ringArea = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return a / 2; };
function inRing(x, y, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
const inPoly = (x, y, p) => inRing(x, y, p[0]) && !p.slice(1).some(h => inRing(x, y, h));
const bboxOf = g => { const b = [Infinity, Infinity, -Infinity, -Infinity]; polysOf(g).forEach(p => p[0].forEach(([x, y]) => { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; })); return b; };
function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); const x = ax + t * dx - px, y = ay + t * dy - py; return Math.sqrt(x * x + y * y); }
/** un point bien dans la commune (plus grande partie, loin des bords) : étiquette, et pour trouver sa région */
function insidePoint(g) {
    const polys = polysOf(g); if (!polys.length) return null;
    const big = polys.map(p => [p, Math.abs(ringArea(p[0]))]).sort((a, b) => b[1] - a[1])[0][0];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; big[0].forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
    const k = Math.cos(((y0 + y1) / 2) * Math.PI / 180) || 1;
    const dist = (x, y) => { let d = Infinity; big.forEach(r => { for (let a = 0, b = r.length - 1; a < r.length; b = a++) d = Math.min(d, segDist(x * k, y, r[a][0] * k, r[a][1], r[b][0] * k, r[b][1])); }); return d; };
    let best = null, bd = -1;
    for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { const x = x0 + (x1 - x0) * (i + .5) / 10, y = y0 + (y1 - y0) * (j + .5) / 10; if (!inPoly(x, y, big)) continue; const d = dist(x, y); if (d > bd) { bd = d; best = [x, y]; } }
    return best || [(x0 + x1) / 2, (y0 + y1) / 2];
}
const uniq = (list, not = []) => { const seen = new Set(not.map(fold)); return list.filter(x => { const f = fold(x); if (!x || !f || seen.has(f)) return false; seen.add(f); return true; }); };
/** un texte UTF-8 lu deux fois (« WekweÃ¨tÃ¬ ») : remis d'aplomb quand c'est sûr */
function fixText(v) {
    if (!/[ÃÂ][\u0080-\u00ff]/.test(v)) return v;
    try { const b = Buffer.from(v, 'latin1'), t = b.toString('utf8'); return t.includes('\ufffd') ? v : t; } catch (_) { return v; }
}
const splitNames = v => String(v || '').split(';').map(s => s.trim()).filter(Boolean);

/** les communes d'OpenStreetMap (osmium export, une ligne par polygone) */
async function readOsm(file, c) {
    const levels = new Set((c.levels || []).map(String)), re = c.codeRe ? new RegExp(c.codeRe) : null, byCode = new Map();
    const rl = readline.createInterface({input: fs.createReadStream(file, 'utf8'), crlfDelay: Infinity});
    let seen = 0, cand = 0; const keyN = new Map(), samples = [];
    for await (const line0 of rl) {
        const line = line0.replace(/^\x1e/, '').trim(); if (!line) continue;
        let f; try { f = JSON.parse(line); } catch (_) { continue; }
        const t = f.properties || {}; seen++;
        if (t.boundary !== 'administrative' || !levels.has(String(t.admin_level)) || !polysOf(f.geometry).length || !t.name) continue;
        let code = ''; cand++;
        // pour comprendre un pays où peu de communes ont un code : quelles clés portent des chiffres (journal seulement)
        for (const [k, v] of Object.entries(t)) if (/\d{3,}/.test(String(v)) && !/^(@|name|population|wikidata|wikipedia|source)/.test(k)) keyN.set(k, (keyN.get(k) || 0) + 1);
        if (samples.length < 3) samples.push(Object.fromEntries(Object.entries(t).filter(([k]) => !/^name:/.test(k))));
        if ((c.codeTags || []).length) { for (const k of c.codeTags) { const v = String(t[k] ?? '').trim(); const m = re ? v.match(re) : null; if (v && (!re || m)) { code = (m && m[1] ? m[1] : v).replace(/^GM/, ''); break; } } if (!code) continue; }
        else code = 'r' + String(t['@id'] ?? '').replace(/\D/g, '');
        if (!code || code === 'r') continue;
        const lv = Number(t.admin_level), old = byCode.get(code);
        if (old && old.lv >= lv) continue; // la ville-arrondissement (Berlin, Vienne) : le niveau le plus fin
        const alt = uniq(ALT_TAGS.flatMap(k => splitNames(t[k])), [t.name]);
        byCode.set(code, {lv, code, name: String(t.name), alt, geometry: f.geometry});
    }
    console.log(`${c.c} : ${seen} polygones lus, ${cand} au bon niveau, ${byCode.size} communes avec un code`);
    if (cand && byCode.size < cand / 2) {
        console.log(`${c.c} : clés avec des chiffres (pour choisir codeTags) : ` + [...keyN].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, n]) => `${k}=${n}`).join(', '));
        console.log(`${c.c} : exemples : ` + JSON.stringify(samples).slice(0, 1500));
    }
    return [...byCode.values()];
}
/** les communes de geoBoundaries (licence vérifiée avant) */
function readGb(file, c) {
    const used = new Set();
    return JSON.parse(fs.readFileSync(file, 'utf8')).features.filter(f => polysOf(f.geometry).length && f.properties?.shapeName).map((f, i) => {
        const p = f.properties; let code = String(p.shapeISO || p.shapeID || '').trim() || `gb${i}`;
        if (used.has(code)) code += `-${i}`;
        used.add(code);
        const raw = fixText(String(p.shapeName).trim()), alt = [];
        let name = raw;
        if (c.stripPrefix) { const n2 = name.replace(new RegExp(c.stripPrefix, 'u'), '').trim(); if (n2 && n2 !== name) { alt.push(name); name = n2; } } // « Općina Lasinja » → « Lasinja »
        if (c.titleCase && name === name.toUpperCase()) name = name.toLowerCase().replace(/(^|[\s\-'’(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()); // « MOCIU » → « Mociu »
        return {code, name, alt, geometry: f.geometry};
    });
}

async function main() {
    const [CC0, SRC, OUT] = process.argv.slice(2), CC = String(CC0 || '').toUpperCase();
    if (!/^[A-Z]{2}$/.test(CC) || !SRC || !OUT) { console.error('Usage : NODE_PATH=… node scripts/communes-monde/build.js <CC> <dossier des sources> <dossier de sortie>'); process.exit(2); }
    const {topology} = require('topojson-server'), {presimplify, simplify, quantile} = require('topojson-simplify'), {feature, quantize} = require('topojson-client');
    const c = CONF.countries.find(x => x.c === CC) || {c: CC, codes: '', word: 'communes'};
    if (c.off) { console.error(`${CC} : mis de côté (licence ${c.licenceStatus || 'à vérifier'}) : rien n'est fabriqué.`); process.exit(5); }
    const dir = path.join(SRC, CC), has = f => fs.existsSync(path.join(dir, f));
    let comms, meta;
    if (has('osm.geojsonseq')) {
        const m = has('osm-meta.json') ? JSON.parse(fs.readFileSync(path.join(dir, 'osm-meta.json'), 'utf8')) : {};
        comms = await readOsm(path.join(dir, 'osm.geojsonseq'), c);
        meta = {...OSM, source: `OpenStreetMap, extrait Geofabrik${m.date ? ` du ${String(m.date).slice(0, 10)}` : ''}`, url: /^https:\/\//.test(m.url || '') ? m.url : 'https://download.geofabrik.de/'};
    } else if (has('gb.geojson')) {
        const m = JSON.parse(fs.readFileSync(path.join(dir, 'gb-meta.json'), 'utf8')), lic = OUVERTES[String(m.boundaryLicense || '').trim()];
        if (!lic) { console.error(`${CC} : licence « ${m.boundaryLicense} » pas dans la liste des licences ouvertes : RIEN n'est fabriqué (lien seulement).`); process.exit(3); }
        comms = readGb(path.join(dir, 'gb.geojson'), c);
        const src = String(m.boundarySource || '').replace(/\s+/g, ' ').trim().slice(0, 160);
        meta = {attr: `Fond : geoBoundaries (${lic[0]}) ; ${src}`.slice(0, 200), licence: `${lic[0]} — ${src} ; compilation geoBoundaries (CC BY 4.0)`.slice(0, 200), licence_url: lic[1] || GB_URL,
            source: `geoBoundaries gbOpen ${m.boundaryISO || ''} ${m.boundaryType || ''} (${m.boundaryYearRepresented || m.boundaryYear || '?'})`.replace(/\s+/g, ' '), url: GB_URL};
    } else { console.error(`${CC} : pas de source dans ${dir} (osm.geojsonseq ou gb.geojson : bash scripts/communes-monde/sources.sh ${CC} ${SRC})`); process.exit(2); }
    if (comms.length < 2) { console.error(`${CC} : ${comms.length} commune(s) seulement : rien n'est fabriqué.`); process.exit(4); }
    comms.sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));

    // la région (Natural Earth, déjà dans l'app) de chaque commune
    const adm1File = path.join(ROOT, 'assets/data/geo/pays', `adm1-${CC}.json.gz`);
    const adm1 = fs.existsSync(adm1File) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(adm1File)).toString('utf8')) : null;
    const regions = adm1 ? feature(adm1.topo, adm1.topo.objects.z).features.map(f => ({id: String(f.properties.i), geom: f.geometry, bbox: bboxOf(f.geometry)})) : [];
    const regionAt = ([x, y]) => {
        const hit = regions.find(z => x >= z.bbox[0] && x <= z.bbox[2] && y >= z.bbox[1] && y <= z.bbox[3] && polysOf(z.geom).some(p => inPoly(x, y, p))); if (hit) return hit.id;
        let best = '', bd = Infinity; regions.forEach(z => polysOf(z.geom).forEach(p => p[0].forEach(([px, py]) => { const d = (px - x) ** 2 + (py - y) ** 2; if (d < bd) { bd = d; best = z.id; } }))); return best;
    };
    const feats = comms.map(k => {
        const pt = insidePoint(k.geometry);
        return {type: 'Feature', geometry: k.geometry, properties: {i: k.code, n: k.name, a: k.alt.slice(0, 8), p: regions.length && pt ? regionAt(pt) : ''}};
    });

    const ix = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/geo/pays/index.json'), 'utf8')).countries.find(x => x.c === CC);
    const nameFr = ix?.n || CC, built = new Date().toISOString().slice(0, 10), cc = CC.toLowerCase();
    const regionName = new Map(regions.map(z => [z.id, String(adm1.topo.objects.z.geometries.find(g => String(g.properties.i) === z.id)?.properties?.n || z.id)]));

    /** un pack : topologie (limites partagées) simplifiée jusqu'à ≈ 40 points par commune, puis quantifiée */
    function makePack(list, part) {
        let topo = topology({z: {type: 'FeatureCollection', features: list}}, 1e6);
        const total = topo.arcs.reduce((n, a) => n + a.length, 0), target = 40 * list.length + 4000, keep = Math.min(1, target / Math.max(1, total));
        // un pas de quantification d'environ 60 m (2e4 pour un pays moyen, plus pour un très grand pays)
        const span = Math.max(...[0, 1].map(k => { let lo = Infinity, hi = -Infinity; list.forEach(f => { const b = bboxOf(f.geometry); lo = Math.min(lo, b[k]); hi = Math.max(hi, b[k + 2]); }); return hi - lo; }));
        const q = Math.round(Math.max(2e4, Math.min(2e5, span * 111 / .06)));
        if (keep < 1) { topo = presimplify(topo); topo = simplify(topo, quantile(topo, keep)); topo = quantize(topo, q); } else topo = topology({z: {type: 'FeatureCollection', features: list}}, q);
        const simple = feature(topo, topo.objects.z).features;
        topo.objects.z.geometries.forEach((g, i) => {
            const pr = g.properties || {}, geom = simple[i]?.geometry, b = bboxOf(geom), pt = geom && insidePoint(geom);
            if (pt && polysOf(geom).length) { const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, big = polysOf(geom).sort((x, y) => Math.abs(ringArea(y[0])) - Math.abs(ringArea(x[0])))[0]; if (!inPoly(cx, cy, big)) pr.l = pt.map(r3); }
            Object.keys(pr).forEach(k => { if (pr[k] === undefined || pr[k] === '' || (Array.isArray(pr[k]) && !pr[k].length)) delete pr[k]; });
            g.properties = pr; delete g.id;
        });
        topo.objects.z.geometries = topo.objects.z.geometries.filter(g => g.type);
        const kept = topo.objects.z.geometries;
        const bb = [Infinity, Infinity, -Infinity, -Infinity]; simple.forEach(f => { const b = bboxOf(f.geometry); if (b[0] < bb[0]) bb[0] = b[0]; if (b[1] < bb[1]) bb[1] = b[1]; if (b[2] > bb[2]) bb[2] = b[2]; if (b[3] > bb[3]) bb[3] = b[3]; });
        const pack = `tw-communes_${cc}${part ? '_' + part.p : ''}`;
        const out = {v: 1, id: `w-${CC}-communes`, cc: CC, ...(part ? {part: part.p, partName: part.n, partCode: part.code} : {}),
            name: `${nameFr}${part ? ' · ' + part.n : ''} — communes (${c.word || 'communes'})`, word: c.word || 'communes', codes: c.codes || '',
            ...meta, built, quality: c.q || '', pfx: `${CC}-`, ...(regions.length ? {parentBase: `adm1-${CC}`, parentWord: 'la région'} : {}),
            country: adm1?.country || [fold(nameFr), cc, ...(ix?.a || [])], view: adm1?.view || ix?.v || bb.map(r3), bbox: bb.map(r3),
            rows: [], units: kept.length, topo}; // rows : vide (les communes sont dans topo) ; le lecteur des grands packs veut seulement la clé
        fs.mkdirSync(OUT, {recursive: true});
        const buf = zlib.gzipSync(JSON.stringify(out), {level: 9});
        fs.writeFileSync(path.join(OUT, `${pack}.json.gz`), buf);
        console.log(`${pack} : ${kept.length} ${c.word || 'communes'}, ${(buf.length / 1e6).toFixed(2)} Mo (gzip), ${meta.licence}`);
        if (buf.length > 20e6) console.warn(`::warning::${pack} dépasse 20 Mo : à découper (split dans pays.json)`);
        return {pack, buf, units: kept.length, bbox: bb.map(r3)};
    }
    const made = [];
    if (c.split && regions.length) {
        // un pack par région (État, province…) : le code de la région → un nom de pack court (« US-CA » → tw-communes_us_ca)
        const byRegion = new Map(); feats.forEach(f => { const k = f.properties.p || ''; if (!byRegion.has(k)) byRegion.set(k, []); byRegion.get(k).push(f); });
        const used = new Set();
        for (const [code, list] of [...byRegion.entries()].sort()) {
            if (!code || list.length < 1) { console.warn(`${CC} : ${list.length} commune(s) hors des régions : mises de côté`); continue; }
            const p = partId(code, used); used.add(p);
            made.push({...makePack(list, {p, n: regionName.get(code) || code, code}), part: {p, n: regionName.get(code) || code, code}});
        }
    } else made.push(makePack(feats, null));

    // le sommaire de la version GitHub, et le petit index des pays (les autres lignes sont gardées)
    const mf = path.join(OUT, 'telech-w-manifest.json');
    let m = {version: '', packs: {}}; try { const o = JSON.parse(fs.readFileSync(mf, 'utf8')); if (o && typeof o.packs === 'object') m = o; } catch (_) {}
    Object.keys(m.packs).filter(k => k === `tw-communes_${cc}` || k.startsWith(`tw-communes_${cc}_`)).forEach(k => delete m.packs[k]); // l'ancien découpage du pays
    made.forEach(x => { m.packs[x.pack] = {name: `${x.pack}.json.gz`, size: x.buf.length, sha256: crypto.createHash('sha256').update(x.buf).digest('hex'), built, rows: x.units, licence: meta.licence, source: meta.source, url: meta.url}; });
    m.version = built; fs.writeFileSync(mf, JSON.stringify(m, null, 1) + '\n');
    const xf = path.join(OUT, 'communes-monde.json');
    let x = null; try { x = JSON.parse(fs.readFileSync(xf, 'utf8')); } catch (_) {}
    if (!x || !Array.isArray(x.countries)) x = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/geo/communes-monde.json'), 'utf8'));
    x.countries = x.countries.filter(e => e.c !== CC);
    const sum = k => made.reduce((n, y) => n + (k === 'size' ? y.buf.length : y.units), 0);
    x.countries.push({c: CC, ...(c.split && made[0]?.part ? {parts: made.map(y => ({p: y.part.p, n: y.part.n, code: y.part.code, pack: y.pack, size: y.buf.length, units: y.units, bbox: y.bbox}))} : {pack: made[0].pack}),
        n: nameFr, ct: c.ct || '', word: c.word || 'communes', units: sum('units'), size: sum('size'), built, q: c.q || 'complet', ...(c.qn ? {qn: c.qn} : {}),
        licence: meta.licence, source: meta.source, url: meta.licence_url, src: c.src || ''});
    x.countries.sort((a, b) => a.n.localeCompare(b.n, 'fr')); x.version = built;
    fs.writeFileSync(xf, JSON.stringify(x, null, 1) + '\n');
}
/** « US-CA » → « ca » ; « FI-01 » → « ab » (lettres seulement : le nom du pack n'accepte que a-z) ; unique */
function partId(code, used) {
    let p = String(code).split('-').pop().toLowerCase().replace(/[0-9]/g, d => 'abcdefghij'[d]).replace(/[^a-z]/g, '').slice(0, 8);
    if (p.length < 2) p = (p + 'xx').slice(0, 2);
    let q = p, i = 0; while (used.has(q)) q = (p.slice(0, 6) + 'abcdefghijklmnopqrstuvwxyz'[i++ % 26] + 'z').slice(0, 8);
    return q;
}
main().catch(e => { console.error(e); process.exit(1); });
