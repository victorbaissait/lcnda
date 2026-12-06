#!/usr/bin/env node
'use strict';
/**
 * 🚇 Métros, trams et gares du monde : ce que Wikidata (CC0) et Wikimedia Commons (licence de chaque image) apportent à une ville
 * ou à un pays → <dossier>/<ville|pays>-<id>/wd.json et img.json (lus par build.js).
 *   node scripts/metros-monde/wikidata.js ville <p> <dossier>
 *   node scripts/metros-monde/wikidata.js pays <CC> <dossier>
 * - Le service officiel de requêtes de Wikidata (https://query.wikidata.org/sparql) : les stations et gares (P31 : gare ferroviaire
 *   Q55488, halte Q55678, ancienne gare Q4663385, station de métro Q928830, de RER / S-Bahn Q1793804, souterraine Q22808403, station
 *   de tramway Q2175765) avec leur position (P625), ouverture (P1619, prévue si elle est à venir), fermeture (P3999), état d'usage (P5817 : en travaux, en projet), image (P18), lignes (P81) et nœud
 *   OpenStreetMap (P11693) ; les lignes (ouverture, fermeture) ; pour un pays, les réseaux de tramway (Q12162186) et de tramways à
 *   chevaux (Q832003), même fermés depuis longtemps. Licence des données structurées de Wikidata : CC0 (page Wikidata:Licensing lue).
 * - L'API officielle de Wikimedia Commons (https://commons.wikimedia.org/w/api.php, imageinfo + extmetadata) : pour chaque image,
 *   sa licence et son auteur ; seulement les licences libres (domaine public, CC0, CC BY, CC BY-SA ; jamais NC ni ND ni « fair use ») ;
 *   la vignette de 160 px est gardée dans le pack (aucune image n'est demandée à Internet par l'app), avec l'auteur et la licence.
 * Requêtes polies : une à la fois, pause entre deux, User-Agent descriptif, reprise après 429/5xx. Aucune donnée personnelle envoyée.
 */
const fs = require('node:fs');
const path = require('node:path');

const UA = 'LCNDA-metros-monde/1.0 (+https://github.com/victorbaissait/lcnda; genealogy app, one request at a time)';
const SPARQL = 'https://query.wikidata.org/sparql';
const COMMONS = 'https://commons.wikimedia.org/w/api.php';
const STATION_CLASSES = {Q55488: 'gare', Q55678: 'halte', Q4663385: 'gare', Q928830: 'metro', Q1793804: 'gare', Q22808403: 'metro', Q2175765: 'tram'};
const SYSTEM_CLASSES = ['Q12162186', 'Q832003']; // réseau de tramway ; tramway à chevaux
const IMG_MAX = {ville: 400, pays: 250};
const sleep = ms => new Promise(r => setTimeout(r, ms));

/** la boîte d'une ville (cercle de r km → carré, en degrés) */
function boxOf(v) { const dl = v.r / 111, dw = v.r / (111 * Math.cos(Math.abs(v.lat) * Math.PI / 180)); return [v.lon - dw, v.lat - dl, v.lon + dw, v.lat + dl].map(x => Math.round(x * 1e5) / 1e5); }

/** les requêtes (texte SPARQL) d'une ville ou d'un pays */
function queries(kind, conf) {
    const types = Object.keys(STATION_CLASSES).map(q => `wd:${q}`).join(' ');
    let where;
    if (kind === 'ville') { const b = boxOf(conf); where = `SERVICE wikibase:box { ?s wdt:P625 ?coord . bd:serviceParam wikibase:cornerSouthWest "Point(${b[0]} ${b[1]})"^^geo:wktLiteral . bd:serviceParam wikibase:cornerNorthEast "Point(${b[2]} ${b[3]})"^^geo:wktLiteral . }`; }
    else { if (!/^Q\d+$/.test(conf.wd || '')) throw new Error('pays sans élément Wikidata : ' + conf.c); where = `?s wdt:P17 wd:${conf.wd} ; wdt:P625 ?coord .`; }
    const q = {
        stations: `SELECT ?s ?sLabel ?t ?coord ?open ?close ?img ?osm ?use WHERE { VALUES ?t { ${types} } ?s wdt:P31 ?t . ${where} OPTIONAL { ?s wdt:P1619 ?open } OPTIONAL { ?s wdt:P3999 ?close } OPTIONAL { ?s wdt:P18 ?img } OPTIONAL { ?s wdt:P11693 ?osm } OPTIONAL { ?s wdt:P5817 ?use } SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en,mul". } }`,
        lines: `SELECT ?s ?line ?lineLabel ?lopen ?lclose WHERE { VALUES ?t { ${types} } ?s wdt:P31 ?t . ${where} ?s wdt:P81 ?line . OPTIONAL { ?line wdt:P1619 ?lopen } OPTIONAL { ?line wdt:P3999 ?lclose } SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en,mul". } }`,
    };
    if (kind === 'pays') q.systems = `SELECT ?s ?sLabel ?open ?close ?coord ?place ?placeLabel ?pcoord ?img WHERE { VALUES ?t { ${SYSTEM_CLASSES.map(x => `wd:${x}`).join(' ')} } ?s wdt:P31 ?t ; wdt:P17 wd:${conf.wd} . OPTIONAL { ?s wdt:P1619 ?open } OPTIONAL { ?s wdt:P571 ?open } OPTIONAL { ?s wdt:P3999 ?close } OPTIONAL { ?s wdt:P576 ?close } OPTIONAL { ?s wdt:P625 ?coord } OPTIONAL { ?s wdt:P131 ?place . OPTIONAL { ?place wdt:P625 ?pcoord } } OPTIONAL { ?s wdt:P18 ?img } SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en,mul". } }`;
    return q;
}

async function get(url, {accept = 'application/json', tries = 5, binary = false} = {}) {
    for (let i = 0; ; i++) {
        let r;
        try { r = await fetch(url, {headers: {'User-Agent': UA, Accept: accept}}); } catch (e) { if (i >= tries) throw e; await sleep(5000 * (i + 1)); continue; }
        // la réponse peut être coupée en route (« TypeError: terminated ») : on la relit en entier, sinon on redemande
        if (r.ok) { try { return binary ? {buf: Buffer.from(await r.arrayBuffer()), type: r.headers.get('content-type') || ''} : await r.json(); } catch (e) { if (i >= tries) throw e; await sleep(5000 * (i + 1)); continue; } }
        if ((r.status === 429 || r.status >= 500) && i < tries) { const ra = Number(r.headers.get('retry-after')) || 0; await sleep(Math.max(ra * 1000, 10000 * (i + 1))); continue; }
        throw new Error(`HTTP ${r.status} : ${url.slice(0, 120)}`);
    }
}
const sparql = async q => { const r = await get(`${SPARQL}?query=${encodeURIComponent(q)}`, {accept: 'application/sparql-results+json'}); await sleep(1500); return r; };

/** « Special:FilePath/Gare%20de%20X.jpg » → « Gare de X.jpg » */
const fileOf = u => { const m = String(u || '').match(/Special:FilePath\/(.+)$/); return m ? decodeURIComponent(m[1]).replace(/_/g, ' ') : ''; };
/** une licence libre ? (le nom court de Commons : « CC BY-SA 4.0 », « Public domain », « CC0 »…) */
function openLicence(short) {
    const s = String(short || '').trim();
    if (!s || /\b(NC|ND)\b|non[- ]?commercial|no[- ]?deriv|fair use/i.test(s)) return false;
    return /^(CC0|Public domain|PD\b|PDM|CC BY(-SA)? ?\d(\.\d)?|CC BY(-SA)?$|CC-BY(-SA)?-\d|GFDL|FAL|Attribution)/i.test(s);
}
const stripHtml = h => String(h || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);

/** les images : licence et auteur (Commons, 50 par demande), puis la vignette de 160 px (seulement les licences libres) */
async function images(files, max) {
    const out = {}, list = [...new Set(files.filter(Boolean))].slice(0, max);
    for (let i = 0; i < list.length; i += 50) {
        const part = list.slice(i, i + 50);
        const j = await get(`${COMMONS}?action=query&format=json&formatversion=2&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=160&iiextmetadatafilter=LicenseShortName|Artist|LicenseUrl&titles=${encodeURIComponent(part.map(f => 'File:' + f).join('|'))}`);
        await sleep(1000);
        const norm = new Map((j?.query?.normalized || []).map(n => [n.to, n.from]));
        for (const p of j?.query?.pages || []) {
            const ii = p.imageinfo?.[0], em = ii?.extmetadata || {}, title = String(p.title || '').replace(/^File:/, ''), key = (norm.get(p.title) || p.title || '').replace(/^File:/, '') || title;
            const lic = em.LicenseShortName?.value || '';
            if (!ii?.thumburl || !openLicence(lic)) { out[key] = {skip: lic ? `licence non libre : ${lic}` : 'licence inconnue'}; continue; }
            try {
                const t = await get(ii.thumburl, {binary: true, accept: 'image/*'}); await sleep(400);
                if (!/^image\/(jpeg|png|webp|gif)/.test(t.type) || t.buf.length > 60000) { out[key] = {skip: 'vignette refusée'}; continue; }
                out[key] = {d: `data:${t.type.split(';')[0]};base64,${t.buf.toString('base64')}`, a: stripHtml(em.Artist?.value) || 'auteur inconnu', l: lic, lu: /^https:\/\//.test(em.LicenseUrl?.value || '') ? em.LicenseUrl.value : '', u: ii.descriptionurl || `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(title.replace(/ /g, '_'))}`};
            } catch (e) { out[key] = {skip: String(e.message || e).slice(0, 80)}; }
        }
    }
    return out;
}

async function main() {
    const [kind, id, outDir] = process.argv.slice(2);
    if (!['ville', 'pays'].includes(kind) || !id || !outDir) { console.error('usage : wikidata.js ville|pays <id> <dossier>'); process.exit(2); }
    const cat = JSON.parse(fs.readFileSync(process.env.LCNDA_METROS_CATALOGUE || path.join(__dirname, 'villes.json'), 'utf8'));
    const conf = kind === 'ville' ? cat.villes.find(v => v.p === id) : cat.pays.find(p => p.c === id);
    if (!conf) { console.error('inconnu : ' + id); process.exit(2); }
    const dir = path.join(outDir, `${kind}-${id}`); fs.mkdirSync(dir, {recursive: true});
    const q = queries(kind, conf), wd = {date: new Date().toISOString(), source: 'Wikidata (requête SPARQL)', licence: 'CC0 1.0'};
    for (const [k, text] of Object.entries(q)) wd[k] = await sparql(text);
    fs.writeFileSync(path.join(dir, 'wd.json'), JSON.stringify(wd));
    // les images des stations qui en ont une (les plus anciennes d'abord : ce qui parle le plus à un généalogiste)
    const st = (wd.stations?.results?.bindings || []).filter(b => b.img).map(b => [fileOf(b.img.value), Number(String(b.open?.value || '').slice(0, 4)) || 9999]);
    const sys = (wd.systems?.results?.bindings || []).filter(b => b.img).map(b => [fileOf(b.img.value), 0]);
    const files = [...sys, ...st].sort((a, b) => a[1] - b[1]).map(x => x[0]);
    const img = await images(files, IMG_MAX[kind]);
    fs.writeFileSync(path.join(dir, 'img.json'), JSON.stringify(img));
    console.log(`${kind} ${id} : Wikidata ${wd.stations?.results?.bindings?.length || 0} lignes de stations, ${Object.values(img).filter(x => x.d).length} images libres (${Object.values(img).filter(x => x.skip).length} écartées)`);
}

module.exports = {queries, boxOf, fileOf, openLicence, stripHtml, STATION_CLASSES, SYSTEM_CLASSES};
if (require.main === module) main().catch(e => { console.error(e.stack || e); process.exit(1); });
