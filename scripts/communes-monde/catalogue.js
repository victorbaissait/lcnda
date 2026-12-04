#!/usr/bin/env node
'use strict';
/**
 * 🏘 Communes du monde : refait scripts/communes-monde/pays.json (la liste de TOUS les pays proposés) à partir :
 *   - des choix écrits ici à la main : les pays pris dans OpenStreetMap (niveau administratif propre au pays, code officiel),
 *     les pays découpés par région (États-Unis : un pack par État), les pays mis de côté (licence à vérifier, déjà dans l'app) ;
 *   - du catalogue de geoBoundaries gbOpen (geoBoundariesOpen-meta.csv : un jeu par pays et par niveau, avec SA licence, son
 *     nombre d'unités, leur surface moyenne) : pour chaque autre pays, le niveau le plus fin dont la licence est ouverte
 *     (liste OUVERTES de build.js) et qui couvre tout le pays. Pas de GADM (usage non commercial seulement).
 * La qualité de chaque pays est écrite dans pays.json et montrée dans l'app :
 *   - « complet »      : le niveau local (communes, municipalités, paroisses civiles…) sur tout le pays ;
 *   - « partiel »      : le niveau local, mais pas sur tout le pays (OpenStreetMap inégal, jeu qui ne couvre qu'une partie) ;
 *   - « approximatif » : seulement un niveau plus large (districts, cantons, comtés…) : un lieu tombe dans la bonne zone, pas dans sa commune.
 *
 *   node scripts/communes-monde/catalogue.js <geoBoundariesOpen-meta.csv>
 *   (https://raw.githubusercontent.com/wmgeolab/geoBoundaries/main/releaseData/geoBoundariesOpen-meta.csv)
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.join(__dirname, 'pays.json');
const {OUVERTES} = require('./licences.js');

/* ───── pays pris dans OpenStreetMap (extraits Geofabrik ; admin_level du niveau communal de chaque pays) ───── */
const OSM = [
    {c: 'DE', geofabrik: 'europe/germany', levels: [4, 6, 8], codeTags: ['de:amtlicher_gemeindeschluessel'], codeRe: '^\\d{8}$', codes: 'Amtlicher Gemeindeschlüssel (8 chiffres, 09162000)', word: 'Gemeinden', units: 10800},
    {c: 'AT', geofabrik: 'europe/austria', levels: [4, 6, 8], codeTags: ['ref:at:gkz'], codeRe: '^\\d{5}$', codes: 'Gemeindekennziffer (5 chiffres, 90001)', word: 'Gemeinden', units: 2093},
    {c: 'IT', geofabrik: 'europe/italy', levels: [8], codeTags: ['ref:ISTAT', 'ref:istat'], codeRe: '^\\d{6}$', codes: 'code ISTAT (6 chiffres, 015146)', word: 'comuni', units: 7896},
    {c: 'ES', geofabrik: 'europe/spain', levels: [8], codeTags: ['ine:municipio'], codeRe: '^\\d{5}$', codes: 'code INE (5 chiffres, 28079)', word: 'municipios', units: 8131},
    {c: 'PT', geofabrik: 'europe/portugal', levels: [7], codeTags: ['dicofre', 'dico', 'ref:ine'], codeRe: '^\\d{4}$', codes: 'code DICO (4 chiffres, 1106)', word: 'concelhos', units: 308},
    {c: 'NL', geofabrik: 'europe/netherlands', levels: [8], codeTags: ['ref:gemeentecode', 'cbs:code'], codeRe: '^(GM)?\\d{1,4}$', codes: 'code CBS de la commune (0363)', word: 'gemeenten', units: 342},
    {c: 'PL', geofabrik: 'europe/poland', levels: [7], codeTags: ['teryt:terc'], codeRe: '^\\d{7}$', codes: 'TERYT TERC (7 chiffres, 1465011)', word: 'gminy', units: 2477},
    {c: 'CZ', geofabrik: 'europe/czech-republic', levels: [8], codeTags: ['ref'], codeRe: '^\\d{6}$', codes: 'code de la commune (ČSÚ, 6 chiffres, 554782)', word: 'obce', units: 6254},
    {c: 'DK', geofabrik: 'europe/denmark', levels: [7], codeTags: ['ref'], codeRe: '^\\d{3}$', codes: 'kommunekode (3 chiffres, 101)', word: 'kommuner', units: 98},
    {c: 'SE', geofabrik: 'europe/sweden', levels: [7], codeTags: ['ref:scb', 'ref'], codeRe: '^\\d{4}$', codes: 'kommunkod SCB (4 chiffres, 0180)', word: 'kommuner', units: 290},
    {c: 'NO', geofabrik: 'europe/norway', levels: [7], codeTags: ['ref'], codeRe: '^\\d{4}$', codes: 'kommunenummer (4 chiffres, 0301)', word: 'kommuner', units: 357},
    {c: 'FI', geofabrik: 'europe/finland', levels: [8], codeTags: ['ref'], codeRe: '^\\d{3}$', codes: 'kuntanumero (3 chiffres, 091)', word: 'kunnat', units: 308},
    {c: 'MA', geofabrik: 'africa/morocco', levels: [8], codeTags: [], codeRe: '', codes: 'numéro de la limite OpenStreetMap (pas de code officiel ouvert)', word: 'communes', units: 1538, q: 'partiel', qn: 'OpenStreetMap : quelques communes rurales peuvent manquer.'},
    {c: 'HU', geofabrik: 'europe/hungary', levels: [8], codeTags: [], codeRe: '', codes: 'numéro de la limite OpenStreetMap (geoBoundaries a des noms abîmés pour la Hongrie)', word: 'települések', units: 3155},
    // 🇺🇸 États-Unis : les comtés sont déjà dans l'app (us-comtes) ; ici les villes, villages et townships (admin_level 7 et 8),
    //    un pack par État (extraits Geofabrik des États, réunis puis découpés par État) ; pas partout : les zones sans municipalité restent vides
    {c: 'US', geofabrik: 'us-states', levels: [7, 8], codeTags: [], codeRe: '', codes: 'numéro de la limite OpenStreetMap', word: 'municipalités et townships', units: 36000, split: true,
        q: 'partiel', qn: 'Villes, villages et townships d’OpenStreetMap : les zones rurales sans municipalité restent vides (les comtés, eux, sont déjà dans l’app).'},
];
/* ───── geoBoundaries : choix à la main (niveau, nettoyage des noms) quand le choix automatique ne suffit pas ───── */
const GB_FIX = {
    RO: {gb: 'ROU/ADM2', titleCase: true, word: 'comune'},
    GR: {word: 'dímoi'},
    HR: {stripPrefix: '^(Općina|Grad) ', word: 'općine'},
    BG: {word: 'obshtini'},
    DZ: {word: 'communes', q: 'complet'},
    TN: {gb: 'TUN/ADM2', word: 'délégations', codes: 'identifiant geoBoundaries (noms en arabe dans la source : les lieux se rattachent surtout par leurs coordonnées)'}, // ADM3 (secteurs) : noms seulement en arabe
    CA: {word: 'municipalités', q: 'complet', codes: 'identifiant geoBoundaries (subdivisions de recensement de Statistique Canada)'},
    BR: {word: 'municípios', q: 'complet', codes: 'identifiant geoBoundaries (municípios de l’IBGE)'},
    AR: {word: 'departamentos'},
    MX: {word: 'municipios', q: 'complet'},
    AU: {word: 'local government areas', q: 'complet', codes: 'identifiant geoBoundaries (Local Government Areas de l’ABS)'},
    RU: {word: 'raïons', codes: 'identifiant geoBoundaries (noms anglais des raïons : les lieux se rattachent surtout par leurs coordonnées)'},
    // noms abîmés ou absents au niveau choisi automatiquement : un niveau au-dessus, aux noms lisibles
    IR: {gb: 'IRN/ADM2', word: 'shahrestans', q: 'approximatif', qn: 'Les dehestans (ADM4) ont des noms illisibles dans la source : les shahrestans (comtés) à la place.'},
    BJ: {gb: 'BEN/ADM2', word: 'communes', q: 'complet'}, // les 77 communes (ADM3 : arrondissements aux accents perdus)
    FJ: {gb: 'FJI/ADM3', word: 'tikina', q: 'approximatif', qn: 'Les zones de recensement (ADM4) n’ont que des numéros : les tikina (districts) à la place.'},
    QA: {gb: 'QAT/ADM1', word: 'municipalités', q: 'complet'}, // ADM2 : des numéros à la place des noms
    IN: {gb: 'IND/ADM3', word: 'tehsils et taluks', q: 'approximatif', qn: 'Les 650 000 villages de l’Inde (ADM5) seraient trop lourds : les sous-districts (tehsils, taluks) à la place.'},
    // le niveau municipal d'un pays, même étendu (surface moyenne au-dessus de 600 km²) : « complet »
    ...Object.fromEntries(['RS', 'ME', 'MK', 'AL', 'BA', 'CO', 'GT', 'HN', 'SV', 'NI', 'CR', 'PA', 'EC', 'VE', 'CL', 'UY', 'PY', 'BO', 'IS', 'LT', 'LV', 'EE', 'CY', 'MT', 'UA', 'JP', 'KR', 'TW', 'PH', 'VN', 'TH', 'NZ', 'ZA', 'CU', 'DO', 'PR', 'JM']
        .map(c => [c, {q: 'complet'}])),
};
// noms tout en majuscules dans la source : « PANAMÁ » → « Panamá »
['PA', 'GQ', 'SO', 'PK', 'SG'].forEach(c => { GB_FIX[c] = {...GB_FIX[c], titleCase: true}; });
/* ───── mis de côté ───── */
// Déjà dans l'app (assets/data/geo/<pays>-communes.json.gz ; l'outre-mer français est dans fr-communes)
const SHIPPED = new Set(['FR', 'BE', 'CH', 'LU', 'GP', 'MQ', 'RE', 'YT', 'GF', 'PM', 'BL', 'MF']);
// Sources officielles prévues, DÉSACTIVÉES tant que la licence n'a pas été lue (sources.sh s'arrête ; l'app : lien seulement)
const OFFICIEL = [
    {c: 'GB', src: 'officiel', off: true, licenceStatus: 'à vérifier', q: 'partiel', word: 'paroisses civiles',
        qn: 'Le Royaume-Uni n’a pas de communes partout : paroisses civiles là où elles existent, sinon les zones sans paroisse (Angleterre et pays de Galles, ONS) ; Écosse et Irlande du Nord à part.',
        plan: 'ONS Open Geography Portal « Parishes and Non Civil Parished Areas » (Angleterre, pays de Galles), annoncé sous Open Government Licence v3 avec © Crown copyright (Ordnance Survey) ; Écosse : paroisses civiles de 1930 (National Records of Scotland) ; Irlande du Nord : townlands (OpenDataNI). Licences non lues : pages injoignables depuis l’atelier.',
        url: 'https://geoportal.statistics.gov.uk/'},
    {c: 'IE', src: 'officiel', off: true, licenceStatus: 'à vérifier', q: 'complet', word: 'electoral divisions et townlands',
        plan: 'Tailte Éireann (ex-Ordnance Survey Ireland), « Electoral Divisions » et « Townlands » sur data.gov.ie, annoncés sous CC BY 4.0. Licence non lue : pages injoignables depuis l’atelier.',
        url: 'https://data.gov.ie/'},
    {c: 'SK', src: 'officiel', off: true, licenceStatus: 'à vérifier', q: 'complet', word: 'obce',
        plan: 'ÚGKK SR (Úrad geodézie, kartografie a katastra), limites des obce (ZBGIS) ; geoBoundaries a des noms sans leurs lettres accentuées (« Dobiina » pour Dobšiná). Licence non lue : pages injoignables depuis l’atelier.',
        url: 'https://www.geoportal.sk/'},
    {c: 'SI', src: 'officiel', off: true, licenceStatus: 'à vérifier', q: 'complet', word: 'občine',
        plan: 'GURS (Geodetska uprava Republike Slovenije), registre des unités spatiales (RPE : občine, naselja). Licence non lue : pages injoignables depuis l’atelier.',
        url: 'https://www.e-prostor.gov.si/'},
];
const CONTINENTS = {'Africa': 'Afrique', 'Asia': 'Asie', 'Europe': 'Europe', 'Latin America and the Caribbean': 'Amérique latine et Caraïbes', 'Northern America': 'Amérique du Nord', 'Oceania': 'Océanie'};
const ISO3_FIX = {XKX: 'XK'};
const COMPLETE_KM2 = 600; // au-dessus : un niveau plus large que la commune (sauf choix ci-dessus)
const MAX_UNITS = 60000;  // au-delà, le pack serait trop lourd : le niveau au-dessus

function parseCsv(text) {
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; continue; }
        if (ch === '"') q = true; else if (ch === ',') { row.push(cur); cur = ''; } else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; } else if (ch !== '\r') cur += ch;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    const [head, ...body] = rows; return body.filter(r => r.length === head.length).map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

function main() {
    const csv = process.argv[2]; if (!csv) { console.error('Usage : node scripts/communes-monde/catalogue.js <geoBoundariesOpen-meta.csv>'); process.exit(2); }
    const rows = parseCsv(fs.readFileSync(csv, 'utf8'));
    const ix = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/geo/pays/index.json'), 'utf8')).countries;
    const iso2 = new Map(ix.map(c => [String(c.a?.[0] || '').toUpperCase(), c.c])); Object.entries(ISO3_FIX).forEach(([a, b]) => iso2.set(a, b));
    const byIso = new Map(); rows.forEach(r => { const c = iso2.get(r.boundaryISO); if (!c) return; if (!byIso.has(c)) byIso.set(c, []); byIso.get(c).push(r); });
    const continentOf = c => CONTINENTS[byIso.get(c)?.[0]?.Continent] || '';
    const out = [], skipped = [];
    OSM.forEach(o => out.push({src: 'osm', ...o, ct: continentOf(o.c), q: o.q || 'complet'}));
    OFFICIEL.forEach(o => out.push({...o, ct: continentOf(o.c), units: 0}));
    const taken = new Set(out.map(o => o.c));
    for (const [c, list] of [...byIso.entries()].sort()) {
        if (taken.has(c) || SHIPPED.has(c)) continue;
        const fix = GB_FIX[c] || {};
        const adm = list.filter(r => /^ADM[1-5]$/.test(r.boundaryType));
        const full = Math.max(0, ...adm.filter(r => r.boundaryType === 'ADM1').map(r => Number(r.admUnitCount) * Number(r.meanAreaSqKM)));
        const ok = adm.filter(r => OUVERTES[String(r.boundaryLicense).trim()] && Number(r.admUnitCount) >= 2 && Number(r.admUnitCount) <= MAX_UNITS)
            .map(r => ({r, units: Number(r.admUnitCount), km2: Number(r.meanAreaSqKM) || 0, cover: full ? Number(r.admUnitCount) * Number(r.meanAreaSqKM) / full : 1}));
        let pick = fix.gb ? ok.find(x => `${x.r.boundaryISO}/${x.r.boundaryType}` === fix.gb) : null;
        if (!pick) {
            const whole = ok.filter(x => x.cover >= 0.9);
            pick = (whole.length ? whole : ok).sort((a, b) => a.km2 - b.km2)[0];
        }
        if (!pick) { skipped.push([c, adm.length ? 'licence non ouverte ou niveau absent' : 'pas de niveau sous le pays']); continue; }
        const q = pick.cover < 0.9 ? 'partiel' : fix.q || (pick.km2 <= COMPLETE_KM2 ? 'complet' : 'approximatif');
        out.push({c, src: 'gb', gb: `${pick.r.boundaryISO}/${pick.r.boundaryType}`, ...(fix.titleCase ? {titleCase: true} : {}), ...(fix.stripPrefix ? {stripPrefix: fix.stripPrefix} : {}),
            codes: fix.codes || 'identifiant geoBoundaries (pas de code officiel dans la source)', word: fix.word || (q === 'approximatif' ? 'districts' : 'communes'), units: pick.units,
            km2: Math.round(pick.km2), ct: continentOf(c), q, ...(fix.qn ? {qn: fix.qn} : pick.cover < 0.9 ? {qn: `Le jeu ne couvre qu’environ ${Math.round(pick.cover * 100)} % du pays.`} : {}),
            gbLicence: String(pick.r.boundaryLicense).trim()});
    }
    out.sort((a, b) => a.c.localeCompare(b.c));
    const old = JSON.parse(fs.readFileSync(OUT, 'utf8'));
    const doc = {_: old._, countries: out, linkOnly: old.linkOnly, skipped: skipped.map(([c, why]) => ({c, why}))};
    fs.writeFileSync(OUT, '{\n  "_": ' + JSON.stringify(doc._) + ',\n  "countries": [\n' + out.map(o => '    ' + JSON.stringify(o)).join(',\n') + '\n  ],\n  "linkOnly": [\n'
        + (doc.linkOnly || []).map(o => '    ' + JSON.stringify(o)).join(',\n') + '\n  ],\n  "skipped": [\n' + doc.skipped.map(o => '    ' + JSON.stringify(o)).join(',\n') + '\n  ]\n}\n');
    const n = k => out.filter(o => o.q === k && !o.off).length;
    console.log(`${out.length} pays (${out.filter(o => o.off).length} mis de côté : licence à vérifier) : ${n('complet')} complets, ${n('partiel')} partiels, ${n('approximatif')} approximatifs ; ${skipped.length} sans jeu ouvert`);
}
/**
 * node scripts/communes-monde/catalogue.js --index [<communes-monde.json fabriqué>]
 * Refait le petit index livré (assets/data/geo/communes-monde.json) pour TOUS les pays de pays.json : les pays déjà fabriqués gardent
 * leur ligne (taille vraie) ; les autres ont une taille estimée (est: true, ≈ 170 octets par commune) jusqu'au passage de l'atelier ;
 * les pays mis de côté (licence à vérifier) ont une ligne « off » (lien seulement) ; un pays découpé : ses régions (Natural Earth, livré).
 */
function makeIndex(builtFile) {
    const zlib = require('node:zlib');
    const conf = JSON.parse(fs.readFileSync(OUT, 'utf8')).countries;
    const xf = path.join(ROOT, 'assets/data/geo/communes-monde.json');
    const cur = JSON.parse(fs.readFileSync(xf, 'utf8'));
    const built = new Map([...(cur.countries || []), ...(builtFile ? JSON.parse(fs.readFileSync(builtFile, 'utf8')).countries || [] : [])].filter(e => !e.est && !e.off).map(e => [e.c, e]));
    const ix = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/geo/pays/index.json'), 'utf8')).countries;
    const nameOf = c => ix.find(x => x.c === c)?.n || c;
    const OSM_L = {licence: 'ODbL 1.0 — © les contributeurs d’OpenStreetMap', source: 'OpenStreetMap (extrait Geofabrik)', url: 'https://www.openstreetmap.org/copyright'};
    const est = units => Math.round(units * 170 + 2000);
    const rows = conf.map(c => {
        const base = {c: c.c, n: nameOf(c.c), ct: c.ct || '', word: c.word || 'communes', q: c.q || 'complet', ...(c.qn ? {qn: c.qn} : {}), src: c.src};
        if (c.off) return {...base, off: true, licenceStatus: c.licenceStatus || 'à vérifier', units: 0, size: 0, qn: c.qn || c.plan, plan: c.plan, url: c.url, licence: '', source: ''};
        const b = built.get(c.c);
        // un pays déjà fabriqué : sa ligne, avec la qualité et le continent du catalogue (et son ancien découpage s'il a changé : estimé)
        if (b && (!!c.split === !!b.parts)) return {...b, ...base, n: b.n || base.n};
        const lic = c.src === 'osm' ? OSM_L : {licence: `${(require('./licences.js').OUVERTES[c.gbLicence] || [c.gbLicence])[0]} ; compilation geoBoundaries (CC BY 4.0)`, source: `geoBoundaries gbOpen ${String(c.gb || '').replace('/', ' ')}`,
            url: (require('./licences.js').OUVERTES[c.gbLicence] || [])[1] || 'https://www.geoboundaries.org/'};
        const row = {...base, pack: `tw-communes_${c.c.toLowerCase()}`, units: c.units || 0, size: est(c.units || 0), est: true, ...lic};
        if (c.split) {
            const f = path.join(ROOT, 'assets/data/geo/pays', `adm1-${c.c}.json.gz`);
            const regs = fs.existsSync(f) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8')).topo.objects.z.geometries.map(g => ({code: String(g.properties.i), n: String(g.properties.n || g.properties.i)})) : [];
            const used = new Set(), per = Math.max(1, Math.round((c.units || 0) / Math.max(1, regs.length)));
            delete row.pack;
            row.parts = regs.sort((a, b) => a.code.localeCompare(b.code)).map(r => { const p = partId(r.code, used); used.add(p); return {p, n: r.n, code: r.code, pack: `tw-communes_${c.c.toLowerCase()}_${p}`, size: est(per), units: per, est: true}; });
        }
        return row;
    }).sort((a, b) => a.n.localeCompare(b.n, 'fr'));
    const out = {v: 2, _: cur._, version: cur.version || '', countries: rows};
    fs.writeFileSync(xf, JSON.stringify(out, null, 1) + '\n');
    console.log(`index : ${rows.length} pays (${rows.filter(r => !r.est && !r.off).length} fabriqués, ${rows.filter(r => r.est).length} estimés, ${rows.filter(r => r.off).length} mis de côté)`);
}
// le même nom de région que build.js (« US-CA » → « ca »)
function partId(code, used) {
    let p = String(code).split('-').pop().toLowerCase().replace(/[0-9]/g, d => 'abcdefghij'[d]).replace(/[^a-z]/g, '').slice(0, 8);
    if (p.length < 2) p = (p + 'xx').slice(0, 2);
    let q = p, i = 0; while (used.has(q)) q = (p.slice(0, 6) + 'abcdefghijklmnopqrstuvwxyz'[i++ % 26] + 'z').slice(0, 8);
    return q;
}
if (require.main === module) { if (process.argv[2] === '--index') makeIndex(process.argv[3]); else main(); }
module.exports = {OSM, GB_FIX, SHIPPED, OFFICIEL};
