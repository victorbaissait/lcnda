'use strict';
/** 🧪 Les moteurs de calcul des cartes (app-carte-*-core.js) : lance les six essais en même temps, sans navigateur ni internet, et fait le total. */
const path = require('node:path'), fs = require('node:fs'), {spawn, spawnSync} = require('node:child_process');
const PARTS = ['geometrie', 'formats', 'stats', 'raster', 'expressions', 'lecture'], CORES = ['geometrie', 'formats', 'stats', 'raster', 'reseau', 'expressions'];
let ok = 0, bad = 0; const t0 = Date.now();
for (const c of CORES) { // syntaxe, et jamais de code fabriqué à la volée
    const f = path.join(__dirname, '../assets/js', `app-carte-${c}-core.js`), p = spawnSync(process.execPath, ['--check', f], {encoding: 'utf8'}), s = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    if (p.status || /\beval\s*\(|new\s+Function|innerHTML|document\.|setTimeout\s*\(\s*['"`]/.test(s)) { bad++; console.error('✗ fichier', f, p.stderr); } else ok++;
}
Promise.all(PARTS.map(n => new Promise(done => {
    const p = spawn(process.execPath, [path.join(__dirname, `test-carte-moteurs-${n}.js`)], {stdio: ['ignore', 'pipe', 'pipe']}); let out = ''; p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; });
    const stop = setTimeout(() => p.kill('SIGKILL'), 90000); p.on('close', code => { clearTimeout(stop); process.stdout.write(out); const m = /: (\d+) réussis, (\d+) ratés\s*$/m.exec(out); if (m) { ok += +m[1]; bad += +m[2]; if (code && !+m[2]) bad++; } else { bad++; console.error(`✗ ${n} : arrêté avant la fin (code ${code})`); } done(); });
}))).then(() => { console.log(`\nMoteurs des cartes : ${ok} réussis, ${bad} ratés (${Math.round((Date.now() - t0) / 1000)} s)`); process.exit(bad ? 1 : 0); });
