#!/usr/bin/env node
/* Les grands mélanges les plus durs, encore plus durs : reprend les meilleurs niveaux « mélange » déjà trouvés (out/ch21-*.jsonl)
 * et continue la montée par mutations, avec une recherche plus large ; garde le résultat seulement s'il est plus dur et que
 * chaque mécanisme sert encore (mêmes vérifications que gen.js). La ligne écrite dit d'où elle vient (from : la forme d'avant),
 * pour que select.js ne garde pas les deux.
 * usage : node tools/cartons2-gen/climb.js <graine> <part> <parts> <pas> <combien> <minutes>  → out/ch21-climb-<graine>-<part>.jsonl
 *   C2_ONLY=<mécanisme> : ne reprendre que les mélanges qui l'ont (pour qu'il y en ait aussi parmi les plus durs).
 *   Jamais un niveau déjà publié (base1820.json) : seulement des candidats pas encore pris.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const G = require('./gen.js');
const E = G.E;
const [SEED, PART, PARTS, STEPS, TOP, MINUTES] = process.argv.slice(2).map(Number);
const OUT = path.join(__dirname, 'out');
const all = [];
for (const f of fs.readdirSync(OUT).filter(x => /^ch21-/.test(x))) for (const l of fs.readFileSync(path.join(OUT, f), 'utf8').split('\n')) if (l.trim()) { try { all.push(JSON.parse(l)); } catch (_) { /* ligne coupée */ } }
// jamais un niveau déjà publié (base1820.json) : sa forme d'avant resterait dans le jeu à côté de la nouvelle
const pub = new Set(JSON.parse(fs.readFileSync(path.join(__dirname, 'base1820.json'), 'utf8')).levels.map(l => E.canon(l)));
const from = new Set(all.filter(x => x.from).map(x => x.from)), seen = new Set(pub);
const ONLY = process.env.C2_ONLY || ''; // C2_ONLY=deux : seulement les mélanges qui ont ce mécanisme
const top = all.filter(x => !from.has(E.canon(x)) && (!ONLY || x.mech.includes(ONLY))).sort((a, b) => b.diff - a.diff)
    .filter(x => { const k = E.canon(x); if (seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, TOP).filter((_, k) => k % PARTS === PART);
const file = path.join(OUT, `ch21-climb-${SEED}-${PART}.jsonl`);
const t0 = Date.now(), MAX = 220000;
let done = 0;
for (const x of top) {
    if (Date.now() - t0 > MINUTES * 60000) break;
    G.setMech(x.mech);
    let lv = {t: x.t, o: x.o, pulls: x.pulls, pushes: 0, dark: x.dark};
    let ev = G.evaluate(lv, MAX, 4000); if (!ev || !ev.ok) continue;
    const d0 = ev.diff;
    for (let k = 0; k < STEPS; k++) {
        const m = G.mutate(lv); if (!m) continue;
        m.pulls = lv.pulls;
        const e2 = G.evaluate(m, MAX, 3000); if (!e2 || !e2.ok || !G.usesMech(m, e2)) continue;
        if (e2.diff >= ev.diff) { lv = m; ev = e2; }
    }
    if (ev.diff <= d0 + 2) { process.stderr.write(`= ${d0.toFixed(1)} → ${ev.diff.toFixed(1)}\n`); continue; }
    if (!G.needsMech(lv, ev, MAX * 2, true)) { process.stderr.write(`✗ nécessité ${ev.diff.toFixed(1)}\n`); continue; }
    const rows = lv.t.split('|'); if (rows.length > 12 || Math.max(...rows.map(r => r.length)) > 13) continue;
    const rec = G.record(lv, ev, x.x, {ch: 21, from: E.canon(x)});
    if (G.has('chariot')) rec.pulls = ev.st.pulls;
    fs.appendFileSync(file, JSON.stringify(rec) + '\n'); done++;
    process.stderr.write(`↑ [${x.mech.join(',')}] ${d0.toFixed(1)} → ${rec.diff} (${Math.round((Date.now() - t0) / 1000)} s)\n`);
}
process.stderr.write(`FIN ${done}\n`);
