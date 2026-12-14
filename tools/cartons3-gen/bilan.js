#!/usr/bin/env node
/* Le bilan des essais : par mécanisme et par tranche de difficulté, niveaux trouvés, doublons, temps de calcul,
 * niveaux par heure (sur un cœur), et la difficulté obtenue. Toutes les solutions sont rejouées.
 * usage : node tools/cartons3-gen/bilan.js [--json] */
'use strict';
const fs = require('fs');
const path = require('path');
const E = require('./moteur3.js');
const OUT = path.join(__dirname, 'out'), LOGS = path.join(__dirname, 'logs');
const rows = {};
for (const f of fs.readdirSync(OUT).filter(x => x.endsWith('.jsonl'))) {
    const [mech, seedS] = f.replace('.jsonl', '').split('-'), seed = Number(seedS);
    const L = fs.readFileSync(path.join(OUT, f), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
    // le temps : la ligne FIN du journal (sinon la somme des secs)
    let secs = L.reduce((a, l) => a + l.secs, 0), done = false;
    const log = path.join(LOGS, `${mech}-${seed}.log`);
    if (fs.existsSync(log)) { const m = /FIN (\d+)\/(\d+) en (\d+) s/.exec(fs.readFileSync(log, 'utf8')); if (m) { secs = Number(m[3]); done = true; } }
    const band = L.length ? (L[0].x < 0.6 ? 'facile' : L[0].x < 1.2 ? 'moyen' : 'dur') : '?';
    const r = rows[mech] || (rows[mech] = {mech, n: 0, secs: 0, bad: 0, dup: 0, canon: new Set(), diffs: [], bands: {}});
    r.secs += secs;
    for (const lv of L) {
        const k = E.canon(lv); if (r.canon.has(k)) { r.dup++; continue; } r.canon.add(k);
        const ok = E.replay(E.parse(lv), lv.sol).won; if (!ok) { r.bad++; continue; }
        r.n++; r.diffs.push(lv.diff);
        const b = lv.x < 0.6 ? 'facile' : lv.x < 1.2 ? 'moyen' : 'dur';
        (r.bands[b] = r.bands[b] || {n: 0, secs: 0, diffs: []}).n++; r.bands[b].secs += lv.secs; r.bands[b].diffs.push(lv.diff);
    }
    void band; void done;
}
const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const out = [];
for (const m of ['chrono', 'fusion', 'tapis', 'tourniquet', 'fragile', 'fuite', 'gardien', 'reflet', ...Object.keys(rows).filter(k => !['chrono', 'fusion', 'tapis', 'tourniquet', 'fragile', 'fuite', 'gardien', 'reflet'].includes(k))]) {
    const r = rows[m]; if (!r) continue;
    const perH = r.secs ? r.n / (r.secs / 3600) : 0;
    const bands = Object.fromEntries(Object.entries(r.bands).map(([b, x]) => [b, {n: x.n, secsParNiveau: Math.round(x.secs / x.n * 10) / 10, diffMed: med(x.diffs)}]));
    out.push({mech: m, niveaux: r.n, doublons: r.dup, rejeuKO: r.bad, minutes: Math.round(r.secs / 6) / 10, parHeure: Math.round(perH), diffMin: Math.min(...r.diffs), diffMed: med(r.diffs), diffMax: Math.max(...r.diffs), bands});
}
if (process.argv.includes('--json')) console.log(JSON.stringify(out, null, 1));
else for (const x of out) console.log(`${x.mech.padEnd(16)} ${String(x.niveaux).padStart(4)} niveaux (${x.doublons} doublons, ${x.rejeuKO} KO) en ${String(x.minutes).padStart(6)} min → ${String(x.parHeure).padStart(5)} /h/cœur · diff ${x.diffMin}…${x.diffMed}…${x.diffMax} · ${Object.entries(x.bands).map(([b, v]) => `${b} ${v.n} (${v.secsParNiveau} s, méd ${v.diffMed})`).join(' · ')}`);
