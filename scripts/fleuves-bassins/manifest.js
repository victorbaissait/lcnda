#!/usr/bin/env node
/* 🌊 Fleuves et bassins : ajouter les packs tl-fleuves_*.json.gz du dossier au sommaire de la version « telech-l-donnees »
 * (telech-l-manifest.json, téléchargé avant dans le même dossier ; les autres lignes restent telles quelles).
 *   node scripts/fleuves-bassins/manifest.js <dossier>
 * Les packs OpenStreetMap par pays (tl-fleuves_osm_<pays>) : licence ODbL 1.0, attribution, pays, cadre et ruisseaux en plus (osmExtra).
 * Lancé par .github/workflows/fleuves-bassins.yml ; la ligne d'un pack : scripts/grands-packs.js entryOf (taille, sha256, licence…). */
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const {entryOf} = require('../grands-packs.js');

/** 🗺 un pack OpenStreetMap par pays (tl-fleuves_osm_<pays>, scripts/fleuves-bassins/osm.py) : sa licence ODbL 1.0 (base dérivée, partage à
 *  l'identique), l'attribution, le pays, son cadre et s'il a les ruisseaux — le sommaire le dit, l'app aussi */
function osmExtra(abs, id) {
    const cc = (/^tl-fleuves_osm_([a-z]{2})$/.exec(id) || [])[1]; if (!cc) return {};
    let j = {}; try { j = JSON.parse(zlib.gunzipSync(fs.readFileSync(abs)).toString('utf8')); } catch (_) {}
    if (!/ODbL/.test(String(j.licence || ''))) throw new Error(`${id} : la licence ODbL 1.0 manque dans le pack`);
    return {country: cc, licence: 'ODbL 1.0 (Open Database License)', licence_url: 'https://opendatacommons.org/licenses/odbl/1-0/',
        attribution: '© les contributeurs d’OpenStreetMap', url: 'https://www.openstreetmap.org/copyright', streams: j.streams !== false,
        ...(Array.isArray(j.bbox) && j.bbox.length === 4 ? {bbox: j.bbox.map(Number)} : {}), ...(j.osm ? {osm: String(j.osm).slice(0, 20)} : {})};
}

const dir = process.argv[2];
if (!dir) { console.error('usage : node scripts/fleuves-bassins/manifest.js <dossier>'); process.exit(2); }
const mf = path.join(dir, 'telech-l-manifest.json');
let m = {version: '', packs: {}};
try { const old = JSON.parse(fs.readFileSync(mf, 'utf8')); if (old && typeof old.packs === 'object') m = old; } catch (_) {}
let n = 0;
for (const f of fs.readdirSync(dir).sort()) {
    if (!/^tl-fleuves_([a-z]{2,8}|osm_[a-z]{2})\.json\.gz$/.test(f)) continue;
    const id = f.replace(/\.json\.gz$/, '');
    m.packs[id] = {...entryOf(path.join(dir, f), f), ...osmExtra(path.join(dir, f), id)};
    n++;
    console.log(`${id} : ${(m.packs[id].size / 1e6).toFixed(1)} Mo, ${m.packs[id].rows} cours d’eau, ${m.packs[id].licence}${m.packs[id].streams === false ? ' (sans les ruisseaux)' : ''}`);
}
if (!n) { console.error('aucun pack tl-fleuves_* dans ' + dir); process.exit(1); }
m.version = new Date().toISOString().slice(0, 10);
fs.writeFileSync(mf, JSON.stringify(m, null, 1) + '\n');
console.log(`sommaire : ${Object.keys(m.packs).length} pack(s)`);
