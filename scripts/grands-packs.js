#!/usr/bin/env node
/* 📦 Les grands packs (lots K et L) : ceux qui ne sont PAS livrés avec l'app, mais déposés dans une version GitHub et installés à la
 * demande (Réglages → 🗂 Données, ou le bouton « 📦 Installer (≈ N Mo) » de la page du lot ; lib/grands_packs.php).
 *
 *   node scripts/grands-packs.js <lot> <dossier de sortie>      lot = k, l ou v (v : les galeries d'images, tous les tv-*)
 *
 * Range dans <dossier de sortie> (puis .github/workflows/telech-k.yml / telech-l.yml les déposent dans la version
 * « telech-<lot>-donnees ») :
 *   - lot K : tous les packs par pays tk-patrimoine_<pays> (pas tk-patrimoine_monde, livré) ;
 *   - les deux lots : tout fichier t<lot>-*.json.gz de plus de 3 Mo (la règle des tests : un fichier livré reste petit).
 * Les fichiers sont DÉPLACÉS (ils quittent assets/data : le sommaire assets/data/manifest.json, refait ensuite, ne les compte plus).
 * Le sommaire de la version (telech-<lot>-manifest.json) est complété : les packs déjà en ligne (le fichier téléchargé de la
 * version, s'il est dans le dossier) gardent leur ligne ; ceux d'ici la remplacent.
 *   {"version": "2026-11-27", "packs": {"tk-patrimoine_gb": {"name": "tk-patrimoine_gb.json.gz", "size": N, "sha256": "…", "built": "…",
 *    "rows": N, "licence": "…", "source": "…"}}}
 * 🖼 Lot V, les grandes images (scripts/telech-v/build_galeries.py TV_TAILLE=grand → tv-<famille>-grand.json.gz) : le fichier part aussi
 *   dans la version, et va dans la ligne de son pack : "variants": {"grand": {"name": "tv-<famille>-grand.json.gz", size, sha256, built, rows…}}.
 *   Une ligne refaite (petites images) garde ses « variants », et inversement : les deux tailles se fabriquent à part.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const MAX_SHIPPED = 3e6; // tests/test-telech-k.js, test-telech-l.js : chaque fichier livré pèse moins de 3 Mo
const ROOT = path.join(__dirname, '..');
const DATA = process.env.LCNDA_GP_SRC || path.join(ROOT, 'assets', 'data'); // LCNDA_GP_SRC : un autre dossier (les essais)

/** ce qui part dans la version : la règle, partagée avec les tests */
function isBig(lot, file, size) {
    if (!/^t[klvy]-[a-z]+(_[a-z]{2,8}){0,2}\.json\.gz$/.test(file) || !file.startsWith(`t${lot}-`)) return false;
    if (lot === 'v' || lot === 'y') return true; // y : 🏠 âge des maisons (BDNB), un pack par département : jamais livré (scripts/donnees-ouvertes-plus/build_bdnb.py) // 🖼 les galeries d'images (lot V) : jamais livrées, toujours dans la version
    if (lot === 'k' && /^tk-patrimoine_[a-z]{2}\.json\.gz$/.test(file)) return true;
    return size >= MAX_SHIPPED;
}

/** 🖼 tv-<famille>-grand.json.gz → {id: 'tv-<famille>', taille: 'grand'} (sinon null) */
function variantOf(lot, file) {
    const m = lot === 'v' && /^(tv-[a-z]+(?:_[a-z]{2,8}){0,2})-grand\.json\.gz$/.exec(file);
    return m ? {id: m[1], taille: 'grand'} : null;
}

function entryOf(abs, name) {
    const buf = fs.readFileSync(abs);
    let j = null; try { j = JSON.parse(zlib.gunzipSync(buf).toString('utf8')); } catch (_) {}
    if (!j || !Array.isArray(j.rows)) throw new Error(`${name} : pas un pack lisible (gzip → JSON avec rows)`);
    if (j.mock) throw new Error(`${name} : pack d'essai (images factices, TV_IMAGES=mock) — jamais publié`);
    const str = v => (typeof v === 'string' ? v : '').replace(/\s+/g, ' ').trim().slice(0, 200);
    return {name, size: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex'), built: str(j.built).slice(0, 10), rows: j.rows.length,
        licence: str(j.licence), source: str(j.source), ...(typeof j.url === 'string' && /^https:\/\//.test(j.url) ? {url: j.url} : {})};
}

function main() {
    const [lot, out] = process.argv.slice(2);
    if (!['k', 'l', 'v', 'y'].includes(lot) || !out) { console.error('usage : node scripts/grands-packs.js k|l|v|y <dossier de sortie>'); process.exit(2); }
    fs.mkdirSync(out, {recursive: true});
    const mf = path.join(out, `telech-${lot}-manifest.json`);
    let m = {version: '', packs: {}};
    try { const old = JSON.parse(fs.readFileSync(mf, 'utf8')); if (old && typeof old.packs === 'object') m = old; } catch (_) {}
    let moved = 0;
    for (const f of fs.readdirSync(DATA).sort()) {
        const abs = path.join(DATA, f); if (!fs.statSync(abs).isFile()) continue;
        const v = variantOf(lot, f);
        if (v) {
            const e = entryOf(abs, f), line = m.packs[v.id] && typeof m.packs[v.id] === 'object' ? m.packs[v.id] : {};
            m.packs[v.id] = {...line, variants: {...(line.variants || {}), [v.taille]: e}};
            fs.renameSync(abs, path.join(out, f));
            moved++;
            console.log(`${v.id} (${v.taille}) : ${(e.size / 1e6).toFixed(1)} Mo, ${e.rows} lignes → version ${lot === 'y' ? 'donnees-ouvertes-plus-bdnb' : `telech-${lot}-donnees`}`);
            continue;
        }
        if (!isBig(lot, f, fs.statSync(abs).size)) continue;
        const id = f.replace(/\.json\.gz$/, '');
        const old = m.packs[id];
        m.packs[id] = {...entryOf(abs, f), ...(old && old.variants ? {variants: old.variants} : {})};
        fs.renameSync(abs, path.join(out, f));
        moved++;
        console.log(`${id} : ${(m.packs[id].size / 1e6).toFixed(1)} Mo, ${m.packs[id].rows} lignes → version ${lot === 'y' ? 'donnees-ouvertes-plus-bdnb' : `telech-${lot}-donnees`}`);
    }
    // une ligne dont le fichier n'est ni ici ni déjà en ligne (le dossier ne contient que ce qui a été téléchargé de la version) reste
    m.version = new Date().toISOString().slice(0, 10);
    fs.writeFileSync(mf, JSON.stringify(m, null, 1) + '\n');
    console.log(`${moved} pack(s) rangé(s) ; sommaire : ${Object.keys(m.packs).length} pack(s) dans ${path.relative(ROOT, mf) || mf}`);
}

if (require.main === module) main();
module.exports = {isBig, variantOf, entryOf, MAX_SHIPPED};
