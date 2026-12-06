#!/usr/bin/env node
'use strict';
/**
 * 🚇 Métros, trams et gares du monde : le plan de l'atelier (.github/workflows/metros-monde.yml), sans réseau.
 *   node plan.js lots <quoi> <sommaire en ligne> <lots.json>      → les lots (matrice) : villes et pays groupés par extrait Geofabrik,
 *        répartis pour que chaque lot dure moins de BUDGET (≈ 4 h) ; écrit lots.json et dit la matrice sur la sortie
 *   node plan.js lot <lots.json> <n>                              → les lignes « extrait kind id » du lot n (lot.sh)
 *   node plan.js frais <sommaire> <kind> <id> <date OSM>          → code 0 si le pack déposé est fait de la même date OSM et de la
 *        même version de fabrication (PACK_V de build.js) : il n'est pas refait (sauf LCNDA_METROS_FORCER=1)
 *   node plan.js fusion <sommaire en ligne> <dossier des morceaux> <index> <sortie>
 *        → le sommaire (telech-u-manifest.json) et l'index (metros-monde.json) réunis : les morceaux (parts/*.json, un par pack
 *          fabriqué, de tous les lots) sur le sommaire en ligne ; fait par UN seul travail à la fin (aucune course entre les lots)
 * « quoi » : villes | pays | tout | nouvelles (les villes sans pack déposé, ou au pack d'une version de fabrication plus ancienne :
 *   pv < PACK_V) | une liste (paris,lyon,FR,nouvelles…).
 * Les extraits Geofabrik et leur poids : villes.json (« extraits », refait par decouvrir-villes.js).
 */
const fs = require('node:fs');
const path = require('node:path');
const B = require('./build.js');

const BUDGET = Number(process.env.LCNDA_METROS_BUDGET) || 4 * 3600;   // secondes de travail prévues par lot (un travail GitHub : 6 h au plus)
const MAX_LOTS = 40, ASSET_MAX = 1000;
// le temps prévu (calé sur la fabrication de déc. 2026 : 69 villes en 4 h 30 avec l'ancienne façon)
const COST = {ville: 200, pays: 900, group: 40, dl: 12e6, filter: 40e6, unknown: 300e6};
const readJ = B.readJ;
const catalogue = () => readJ(process.env.LCNDA_METROS_CATALOGUE || path.join(__dirname, 'villes.json'), null) || (() => { throw new Error('catalogue illisible'); })();

/** « quoi » → [{kind, id, g}] (dans l'ordre du catalogue, sans doublon) ; inconnus → warn */
function items(cat, quoi, manifest = {packs: {}}) {
    const want = new Set(), warn = [];
    const toks = String(quoi || '').split(/[\s,]+/).filter(Boolean);
    const add = (k, id) => want.add(`${k}:${id}`);
    for (const t of toks) {
        if (t === 'villes' || t === 'tout') cat.villes.forEach(v => add('ville', v.p));
        if (t === 'pays' || t === 'tout') cat.pays.forEach(p => add('pays', p.c));
        // nouvelles : les villes sans pack déposé, et celles dont le pack est d'une version de fabrication plus ancienne (pv < PACK_V)
        if (t === 'nouvelles') cat.villes.filter(v => { const e = manifest.packs?.[B.packOf('ville', v.p, v.c)]; return !e || !(Number(e.pv) >= B.PACK_V); }).forEach(v => add('ville', v.p));
        if (['villes', 'pays', 'tout', 'nouvelles'].includes(t)) continue;
        if (cat.villes.some(v => v.p === t)) add('ville', t);
        else if (cat.pays.some(p => p.c === t)) add('pays', t);
        else warn.push(t);
    }
    const out = [...cat.villes.filter(v => want.has(`ville:${v.p}`)).map(v => ({kind: 'ville', id: v.p, g: v.geofabrik})),
        ...cat.pays.filter(p => want.has(`pays:${p.c}`)).map(p => ({kind: 'pays', id: p.c, g: p.geofabrik}))];
    return {items: out, warn};
}
const bytesOf = (cat, g) => Number(cat.extraits?.[g]) || COST.unknown;
const groupCost = (cat, g, its) => COST.group + bytesOf(cat, g) / COST.dl + bytesOf(cat, g) / COST.filter * (1 + its.filter(i => i.kind === 'pays').length) + its.reduce((s, i) => s + COST[i.kind], 0);

/** les lots : groupes par extrait (un téléchargement par extrait et par lot), le plus long d'abord dans le lot le moins chargé */
function lots(cat, its, budget = BUDGET) {
    const byG = new Map(); for (const i of its) { if (!byG.has(i.g)) byG.set(i.g, []); byG.get(i.g).push(i); }
    // un groupe trop long pour un seul lot est coupé (l'extrait est alors téléchargé par chacun des morceaux)
    const groups = [];
    for (const [g, l] of byG) {
        const fixed = groupCost(cat, g, []), per = Math.max(1, Math.floor((budget - fixed) / COST.ville));
        for (let i = 0; i < l.length; i += per) { const part = l.slice(i, i + per); groups.push({g, items: part, cost: groupCost(cat, g, part)}); }
    }
    groups.sort((a, b) => b.cost - a.cost || a.g.localeCompare(b.g));
    const total = groups.reduce((s, x) => s + x.cost, 0);
    for (let n = Math.max(1, Math.ceil(total / budget)); ; n++) {
        const L = Array.from({length: n}, (_, k) => ({lot: k + 1, cost: 0, groups: []}));
        for (const gr of groups) { const t = L.reduce((a, b) => (b.cost < a.cost ? b : a)); t.groups.push(gr); t.cost += gr.cost; }
        if (L.every(x => x.cost <= budget * 1.1) || n >= MAX_LOTS) return {lots: L.filter(x => x.groups.length), total};
    }
}

function frais(manifest, kind, id, osmDate, cat = catalogue()) {
    if (process.env.LCNDA_METROS_FORCER === '1' || process.env.LCNDA_METROS_FORCER === 'true') return false;
    const cc = kind === 'ville' ? cat.villes.find(v => v.p === id)?.c : id; if (!cc || !osmDate) return false;
    const e = manifest.packs?.[B.packOf(kind, id, cc)];
    return !!(e && e.osm && e.osm === osmDate && Number(e.pv) === B.PACK_V);
}

/** le sommaire en ligne + les morceaux → {manifest, index} ; l'index garde ce qui est connu des packs déjà déposés */
function fusion(manifest, parts, oldIndex, cat = catalogue()) {
    const m = {version: manifest.version || '', packs: {...(manifest.packs || {})}};
    const ix = B.indexFrom(cat, oldIndex || {});
    for (const p of parts) {
        if (!p || !/^tu-(metro|gares)_[a-z]{2}(_[a-z]{2,8})?$/.test(p.id || '') || !p.manifest?.sha256) continue;
        m.packs[p.id] = p.manifest; if ((p.manifest.built || '') > m.version) m.version = p.manifest.built;
        const e = p.kind === 'ville' ? ix.villes.find(x => x.p === p.key) : ix.pays.find(x => x.c === p.key);
        if (e) Object.assign(e, B.pick(p.index || {}));
    }
    // un pack du sommaire sans poids dans l'index (index perdu, par exemple) : son poids et son nombre de lignes au moins
    for (const e of [...ix.villes, ...ix.pays]) { const x = m.packs[e.pack]; if (x && !e.size) Object.assign(e, {size: x.size, stations: x.rows || 0, built: x.built || ''}); }
    return {manifest: m, index: ix};
}

/**
 * la liste des villes à enregistrer à la fin d'un lancement : celle de la branche (elle a pu changer pendant les heures du
 * lancement : villes ajoutées à la main) + ce que le lancement a appris (l'extrait Geofabrik suivi de chaque ville et de chaque
 * pays, les villes nouvelles trouvées par « decouvrir »). Rien de la branche n'est perdu.
 */
function villes(fromRun, onBranch) {
    const one = require('./decouvrir-villes.js').onePath; // un extrait sans poids (copie de l'index sans « bytes ») ne remplace pas celui de la branche ; « …/ile-de-france/ile-de-france » (copie pyrosm de l'index) → « …/ile-de-france »
    fromRun = {...fromRun, villes: (fromRun.villes || []).map(v => ({...v, geofabrik: one(v.geofabrik)})), pays: (fromRun.pays || []).map(p => ({...p, geofabrik: one(p.geofabrik)})),
        extraits: Object.fromEntries(Object.entries(fromRun.extraits || {}).map(([k, n]) => [one(k), n]))};
    onBranch = {...onBranch, villes: (onBranch.villes || []).map(v => ({...v, geofabrik: one(v.geofabrik)})), pays: (onBranch.pays || []).map(p => ({...p, geofabrik: one(p.geofabrik)}))};
    const out = {...onBranch, villes: (onBranch.villes || []).map(v => ({...v})), pays: (onBranch.pays || []).map(p => ({...p})), extraits: {...(fromRun.extraits || {}), ...(onBranch.extraits || {})}};
    const known = g => !!(fromRun.extraits[g] || onBranch.extraits?.[g]); // un extrait au poids connu (Geofabrik l'a donné un jour)
    const run = new Map((fromRun.villes || []).map(v => [v.p, v])), runP = new Map((fromRun.pays || []).map(p => [p.c, p]));
    for (const v of out.villes) { const x = run.get(v.p); if (x && x.geofabrik && x.c === v.c && known(x.geofabrik)) v.geofabrik = x.geofabrik; }
    for (const p of out.pays) { const x = runP.get(p.c); if (x && x.geofabrik && known(x.geofabrik)) p.geofabrik = x.geofabrik; }
    const ids = new Set(out.villes.map(v => v.p)), wds = new Set(out.villes.map(v => v.wd).filter(Boolean)), gone = new Set(onBranch.retires || []);
    for (const v of fromRun.villes || []) if (!ids.has(v.p) && !(v.wd && wds.has(v.wd)) && !gone.has(v.p)) { out.villes.push({...v}); ids.add(v.p); }
    for (const [k, n] of Object.entries(fromRun.extraits || {})) if (n) out.extraits[k] = n;
    const used = new Set([...out.villes, ...out.pays].map(x => x.geofabrik));
    out.extraits = Object.fromEntries(Object.entries(out.extraits).filter(([k]) => used.has(k)).sort());
    return out;
}

function main() {
    const [cmd, ...a] = process.argv.slice(2);
    if (cmd === 'lots') {
        const cat = catalogue(), man = readJ(a[1], {packs: {}}), {items: its, warn} = items(cat, a[0], man);
        warn.forEach(w => console.error(`::warning::inconnu dans le catalogue : ${w}`));
        const r = lots(cat, its), assets = new Set([...Object.keys(man.packs || {}), ...its.map(i => B.packOf(i.kind, i.id, i.kind === 'ville' ? cat.villes.find(v => v.p === i.id).c : i.id))]).size + 1;
        if (assets > ASSET_MAX) { console.error(`::error::${assets} fichiers dans la version : plus que ${ASSET_MAX}`); process.exit(1); }
        const out = {quoi: a[0], budget: BUDGET, total: Math.round(r.total), assets, lots: r.lots.map(l => ({lot: l.lot, heures: Math.round(l.cost / 360) / 10, n: l.groups.reduce((s, g) => s + g.items.length, 0), groupes: l.groups.map(g => ({g: g.g, items: g.items.map(i => `${i.kind}:${i.id}`)}))}))};
        fs.writeFileSync(a[2], JSON.stringify(out, null, 1) + '\n');
        console.log(JSON.stringify({include: out.lots.map(l => ({lot: l.lot, n: l.n, heures: l.heures}))}));
        console.error(`${its.length} packs, ${out.lots.length} lots, ≈ ${Math.round(r.total / 360) / 10} h de travail en tout ; ${assets} fichiers dans la version (au plus ${ASSET_MAX})`);
        return;
    }
    if (cmd === 'lot') { const L = readJ(a[0], {lots: []}).lots.find(l => String(l.lot) === String(a[1])); if (!L) process.exit(1); for (const g of L.groupes) for (const i of g.items) console.log(`${g.g} ${i.replace(':', ' ')}`); return; }
    if (cmd === 'frais') process.exit(frais(readJ(a[0], {packs: {}}), a[1], a[2], a[3]) ? 0 : 1);
    if (cmd === 'fusion') {
        const dir = a[1], parts = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(f => readJ(path.join(dir, f), null)) : [];
        const r = fusion(readJ(a[0], {version: '', packs: {}}), parts, readJ(a[2], {}));
        fs.mkdirSync(a[3], {recursive: true});
        fs.writeFileSync(path.join(a[3], 'telech-u-manifest.json'), JSON.stringify(r.manifest, null, 1) + '\n');
        fs.writeFileSync(path.join(a[3], 'metros-monde.json'), B.indexText(r.index));
        console.log(`${parts.length} packs neufs ; ${Object.keys(r.manifest.packs).length} packs dans le sommaire`);
        return;
    }
    if (cmd === 'villes') {
        const D = require('./decouvrir-villes.js'), r = villes(readJ(a[0], {villes: []}), readJ(a[1], null) || (() => { throw new Error('liste de la branche illisible'); })());
        fs.writeFileSync(a[1], D.stringify(r)); console.log(`${r.villes.length} villes`); return;
    }
    console.error('usage : plan.js lots <quoi> <sommaire> <lots.json> | lot <lots.json> <n> | frais <sommaire> <kind> <id> <date> | fusion <sommaire> <morceaux> <index> <sortie> | villes <liste du lancement> <liste de la branche>'); process.exit(2);
}

module.exports = {items, lots, frais, fusion, villes, groupCost, BUDGET, COST, ASSET_MAX};
if (require.main === module) { try { main(); } catch (e) { console.error(e.stack || e); process.exit(1); } }
