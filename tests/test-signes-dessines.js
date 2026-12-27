#!/usr/bin/env node
/* 🔣 Aucun signe de l'app ne s'affiche en carré vide. Vu sur de vraies machines : les emojis d'après 2019 (🪟 🪪 🪦…) manquent à Windows 10,
 * 🖧 aux Mac, ＋ ⧉ ⛶… aux Linux sans grande police. L'app prête une petite police libre (assets/fonts/signes-lcnda), famille 'LCNDA signes'.
 *  1. Tout emoji récent écrit dans l'app est dans la plage déclarée par app.css (les deux premières règles ont la même).
 *  2. Les deux fichiers dessinent vraiment chaque signe de leur plage (table des caractères lue dans le .woff2).
 *  3. Toute liste de polices d'une feuille de style finit par 'LCNDA signes'.
 *  4. Dans l'app : sous Linux les signes rares s'ajoutent, sous Windows et sur Mac rien de plus n'est chargé.
 *  5. En maigre comme en gras, c'est bien cette police qui les dessine.
 *  6. À la première ouverture aussi, quand la page se dessine avant l'arrivée de la police.
 *   node tests/test-signes-dessines.js   (NO_BROWSER=1 : sans les parties 4 et 5) */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const R = path.join(__dirname, '..'), lis = f => fs.readFileSync(path.join(R, f), 'utf8');
let rates = 0;
const t = async (nom, f) => { try { await f(); console.log('✓ ' + nom); } catch (e) { rates++; console.log(`✗ ${nom}\n  ${String(e?.message || e).slice(0, 600)}`); } };
const plage = s => { const l = []; for (const m of s.matchAll(/U\+([0-9A-F]+)(?:-([0-9A-F]+))?/gi)) for (let c = parseInt(m[1], 16); c <= parseInt(m[2] || m[1], 16); c++) l.push(c); return l; };
const dit = l => l.map(c => `${String.fromCodePoint(c)} U+${c.toString(16).toUpperCase()}`).join(', ');
/** Les caractères qu'un .woff2 dessine : sa table « cmap » (sous-table 12), dans le flux décompressé */
function dessine(fichier) {
    const b = fs.readFileSync(path.join(R, fichier)); assert.equal(b.toString('latin1', 0, 4), 'wOF2', fichier);
    let i = 48; const n = b.readUInt16BE(12), nombre = () => { let v = 0; for (let k = 0; k < 5; k++) { const o = b[i++]; v = v * 128 + (o & 127); if (!(o & 128)) return v; } throw new Error('nombre'); };
    const tables = []; let place = 0;
    for (let k = 0; k < n; k++) {
        const o = b[i++], id = o & 63, v = o >> 6; if (id === 63) i += 4;
        const long = nombre(), change = id === 10 || id === 11 ? v !== 3 : v !== 0, l = change ? nombre() : long; tables.push({id, place, l}); place += l;
    }
    const d = zlib.brotliDecompressSync(b.subarray(i, i + b.readUInt32BE(20))), c = tables.find(x => x.id === 0), m = d.subarray(c.place, c.place + c.l), codes = new Set();
    for (let k = 0; k < m.readUInt16BE(2); k++) {
        const o = m.readUInt32BE(8 + k * 8); if (m.readUInt16BE(o) !== 12) continue;
        for (let g = 0; g < m.readUInt32BE(o + 12); g++) for (let x = m.readUInt32BE(o + 16 + g * 12); x <= m.readUInt32BE(o + 20 + g * 12); x++) codes.add(x);
    }
    return codes;
}
(async () => {
    const css = lis('assets/css/app.css'), regles = [...css.matchAll(/@font-face\s*\{[^}]*'LCNDA signes'[^}]*\}/g)].map(m => m[0]), emojis = plage(/unicode-range:([^;]+);/.exec(regles[0])[1]);
    const rares = plage(/PLAGE = '([^']+)'/.exec(lis('assets/js/app-signes.js'))[1]), F = 'assets/fonts/signes-lcnda/';
    await t('1. les emojis récents écrits dans l’app sont dans la plage d’app.css', () => {
        assert.equal(regles.length, 3); assert.deepEqual(plage(/unicode-range:([^;]+);/.exec(regles[1])[1]), emojis, 'les deux premières règles ont la même plage'); assert.match(regles[1], /local\('Apple Color Emoji'\).*local\('Segoe UI Emoji'\)/);
        // 1FA70–1FAFF : le bloc où arrivent les nouveaux emojis ; ceux-ci étaient déjà dans Windows 10 (Unicode 12)
        const vieux = new Set(plage('U+1FA70-1FA73, U+1FA78-1FA7A, U+1FA80-1FA82, U+1FA90-1FA95')), sus = new Set([...vieux, ...emojis]), vus = new Map();
        const tour = d => { for (const e of fs.readdirSync(path.join(R, d), {withFileTypes: true})) { const f = `${d}/${e.name}`; if (e.isDirectory()) { if (d === 'lib') tour(f); } else if (/\.(js|css|php)$/.test(e.name)) for (const s of lis(f)) { const c = s.codePointAt(0); if (c >= 0x1FA70 && c <= 0x1FAFF && !vus.has(c)) vus.set(c, f); } } };
        for (const d of ['assets/js', 'assets/css', 'lib', 'electron']) tour(d);
        assert.ok(vus.size > 60, `${vus.size} emojis lus`); assert.equal([...vus].filter(([c]) => !sus.has(c)).map(([c, f]) => `${dit([c])} (${f})`).join(' ; '), '', 'à ajouter : scripts/police-signes/fabriquer.py');
    });
    await t('2. chaque signe des plages est vraiment dans la police', () => {
        const e = dessine(F + 'emojis-recents.woff2'), r = dessine(F + 'signes-rares.woff2'), mac = plage(/unicode-range:([^;]+);/.exec(regles[2])[1]);
        assert.equal(dit(emojis.filter(c => !e.has(c))), ''); assert.ok(emojis.length >= 130, `${emojis.length} emojis`);
        assert.equal(dit(rares.filter(c => !r.has(c))), ''); assert.ok(rares.length > 150); assert.match(regles[2], /signes-rares\.woff2/); assert.equal(dit(mac.filter(c => !r.has(c))), ''); assert.ok(mac.includes(0x1F5A7) && mac.includes(0x23FB), '🖧 (Mac) et ⏻ (Windows 10)');
        for (const f of ['emojis-recents.woff2', 'signes-rares.woff2']) assert.ok(fs.statSync(path.join(R, F + f)).size < 200000, f + ' : petite');
        assert.match(lis(F + 'OFL.txt'), /SIL OPEN FONT LICENSE/i);
    });
    await t('3. toute liste de polices d’une feuille de style finit par \'LCNDA signes\'', () => {
        const manque = [], SANS = new Set(['designs-gen.css', 'apparence-traits.css', 'family-share.css']); let n = 0; // fabriquées ; page à part, sans app.css
        for (const f of fs.readdirSync(path.join(R, 'assets/css')).filter(x => x.endsWith('.css') && !SANS.has(x))) {
            const s = lis('assets/css/' + f).replace(/\/\*[\s\S]*?\*\//g, x => x.replace(/[^\n]/g, ' ')).replace(/@font-face\s*\{[^}]*\}/g, x => x.replace(/[^\n]/g, ' '));
            for (const m of s.matchAll(/(?<![-\w])(font-family|font)\s*:\s*([^;{}]+)/g)) {
                if (/\b(inherit|initial|unset|revert)\b/.test(m[2]) || (m[1] === 'font' && !/\b(sans-serif|serif|monospace|system-ui|cursive|fantasy)\b|var\(--[\w-]*(font|police)[\w-]*/.test(m[2]))) continue;
                n++; if (!/'LCNDA signes'\s*(!important\s*)?$/.test(m[2])) manque.push(`${f}:${s.slice(0, m.index).split('\n').length} ${m[0].slice(0, 60)}`);
            }
        }
        assert.ok(n > 500, `${n} listes lues`); assert.equal(manque.slice(0, 8).join(' ; '), '');
    });
    if (!process.env.NO_BROWSER) await t('4. Linux : tous les signes rares s’ajoutent ; Windows et Mac : seulement les sept qui leur manquent', async () => {
        const nav = await require('playwright').chromium.launch(), code = lis('assets/js/app-signes.js');
        try {
            for (const [ua, attendu] of [['Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36', true], ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', false], ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36', false], ['Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36', false]]) {
                const c = await nav.newContext({userAgent: ua}), p = await c.newPage(); await p.addScriptTag({content: code});
                await p.waitForFunction(() => document.fonts.size > 0);
                const r = await p.evaluate(() => { const l = [...document.fonts], n = s => s.replace(/\s/g, '').toLowerCase(); return {n: l.length, tout: n(l[0].unicodeRange) === n(window.LCNDA_SIGNES.PLAGE), plages: l[0].unicodeRange.split(',').length, police: window.LCNDA_SIGNES.police}; });
                assert.deepEqual([r.n, r.tout, r.police], [1, attendu, "'LCNDA signes'"], ua); if (!attendu) assert.equal(r.plages, 6, ua); await c.close();
            }
        } finally { await nav.close(); }
    });
    // vu sur un vrai Linux : la police était bien chargée, mais pour une seule graisse ; les boutons « ＋ … », en gras, restaient en carrés
    if (!process.env.NO_BROWSER) await t('5. en maigre comme en gras, chaque signe rare est dessiné par la police de l’app', async () => {
        const types = {css: 'text/css', js: 'text/javascript', woff2: 'font/woff2'}, page = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/assets/css/app.css"><script src="/assets/js/app-signes.js"></script>${[400, 700, 900].map(g => `<p id="g${g}" style="font: ${g} 20px 'LCNDA signes'">${rares.map(c => String.fromCodePoint(c)).join('')}</p>`).join('')}`;
        const s = require('http').createServer((q, r) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (q.url === '/') { r.setHeader('content-type', 'text/html'); return r.end(page); } if (!f.startsWith(path.join(R, 'assets')) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', types[f.split('.').pop()] || 'text/plain'); r.end(fs.readFileSync(f)); });
        await new Promise(r => s.listen(0, '127.0.0.1', r)); const nav = await require('playwright').chromium.launch();
        try {
            const p = await nav.newPage(); await p.goto(`http://127.0.0.1:${s.address().port}/`); await p.evaluate(async () => { document.body.getBoundingClientRect(); await document.fonts.ready; await new Promise(r => setTimeout(r, 300)); });
            const d = await p.context().newCDPSession(p); await d.send('DOM.enable'); await d.send('CSS.enable'); const {root} = await d.send('DOM.getDocument');
            for (const g of [400, 700, 900]) {
                const {nodeId} = await d.send('DOM.querySelector', {nodeId: root.nodeId, selector: '#g' + g}), {fonts} = await d.send('CSS.getPlatformFontsForNode', {nodeId});
                assert.equal(fonts.filter(f => !f.isCustomFont).map(f => `${f.familyName} ×${f.glyphCount}`).join(', '), '', `graisse ${g} : ces dessins viennent d’ailleurs`); assert.ok(fonts.reduce((n, f) => n + f.glyphCount, 0) >= rares.length - 2, `graisse ${g}`);
            }
        } finally { await nav.close(); s.close(); }
    });
    // première ouverture, réserve vide : la page se dessine avant l'arrivée de la police ; un signe seul dans son bouton restait en carré
    // (seulement ce qu'aucune police de l'ordinateur ne sait dessiner : le navigateur n'a donc ici qu'une police ordinaire, comme un Linux neuf)
    const ordinaire = process.platform === 'linux' && !process.env.NO_BROWSER ? (() => { try { return require('child_process').execFileSync('fc-match', ['-f', '%{file}', 'DejaVu Sans'], {encoding: 'utf8'}); } catch { return ''; } })() : '';
    if (ordinaire) await t('6. un signe seul, dessiné avant l’arrivée de la police, est repris quand elle arrive', async () => {
        const T = fs.mkdtempSync(path.join(require('os').tmpdir(), 'lcnda-signes-')); fs.mkdirSync(T + '/p'); for (const f of fs.readdirSync(path.dirname(ordinaire)).filter(f => /^DejaVu.*\.ttf$/.test(f))) fs.copyFileSync(path.join(path.dirname(ordinaire), f), T + '/p/' + f); fs.writeFileSync(T + '/fonts.conf', `<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig><dir>${T}/p</dir><cachedir>${T}/c</cachedir><alias><family>sans-serif</family><prefer><family>DejaVu Sans</family></prefer></alias></fontconfig>`);
        const types = {css: 'text/css', js: 'text/javascript', woff2: 'font/woff2'}, seuls = rares.map(c => String.fromCodePoint(c)).filter(c => c.trim());
        const page = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/assets/css/app.css"><script src="/assets/js/app-signes.js"></script>${seuls.map((c, i) => `<button id="b${i}">${c}</button>`).join('')}`;
        const s = require('http').createServer((q, r) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (q.url === '/') { r.setHeader('content-type', 'text/html'); return r.end(page); } if (!f.startsWith(path.join(R, 'assets')) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } const x = f.split('.').pop(); r.setHeader('content-type', types[x] || 'application/octet-stream'); setTimeout(() => r.end(fs.readFileSync(f)), x === 'woff2' ? 900 : 0); });
        await new Promise(r => s.listen(0, '127.0.0.1', r)); const nav = await require('playwright').chromium.launch({env: {...process.env, FONTCONFIG_FILE: T + '/fonts.conf'}});
        try {
            const p = await nav.newPage(); await p.goto(`http://127.0.0.1:${s.address().port}/`); await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); // déjà dessinée une fois
            await p.waitForFunction(() => document.fonts.status === 'loaded' && [...document.fonts].some(f => f.status === 'loaded'), null, {timeout: 20000}); await p.waitForTimeout(400);
            const d = await p.context().newCDPSession(p); await d.send('DOM.enable'); await d.send('CSS.enable'); const {root} = await d.send('DOM.getDocument'); assert.ok(seuls.length > 100); const mal = [];
            for (let i = 0; i < seuls.length; i++) { const {nodeId} = await d.send('DOM.querySelector', {nodeId: root.nodeId, selector: '#b' + i}), {fonts} = await d.send('CSS.getPlatformFontsForNode', {nodeId}); if (!fonts.length || fonts.some(f => !f.isCustomFont)) mal.push(`${seuls[i]} (${fonts.map(f => f.familyName)})`); }
            assert.equal(mal.length, 0, `${mal.length} restés en carré : ${mal.slice(0, 12).join(', ')}`);
        } finally { await nav.close(); s.close(); fs.rmSync(T, {recursive: true, force: true}); }
    });
    console.log(rates ? `✗ ${rates} en échec` : 'Tout est bon.'); process.exit(rates ? 1 : 0);
})();
