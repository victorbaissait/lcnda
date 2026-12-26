/* 🪭 L'éventail des générations : chaque nom et chaque date tiennent dans leur part, à toute profondeur, et la barre nomme la personne du milieu.
 * (Une date plus large que sa part passait sous le trait : « 14 septembre 1840 » se lisait « 4 septembre 1840 ».)
 * node tests/test-eventail.js            VOIR=<dossier> : garde une image par profondeur */
'use strict';
const assert = require('node:assert/strict');
const R = require('./robot-maladroit.js');
// un arbre complet sur huit générations, noms longs et dates entières (tout est inventé)
const SEED = `
    $pre = ['Marie-Antoinette', 'Jean-Baptiste', 'Élisabeth', 'François', 'Marguerite', 'Léonard', 'Marie', 'Pierre']; $noms = ['Lavaudrin-Rochebrune', 'Montredon', 'Coustillac', 'Durand', 'de La Vergne', 'Mazaud', 'Boisredon', 'Lacombe'];
    $mois = ['janvier', 'février', 'septembre', 'octobre', 'novembre', 'décembre']; $type = fn($t) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag = '$t' LIMIT 1")->fetchColumn(); $b = $type('BIRT'); $d = $type('DEAT');
    if ((int) $pdo->query('SELECT count(*) FROM persons')->fetchColumn() === 0) {
        $ip = $pdo->prepare("INSERT INTO persons (first_name, last_name, gender, living_status) VALUES (?, ?, ?, 'deceased')"); $ie = $pdo->prepare("INSERT INTO events (scope, person_id, event_type_id, date_text, year) VALUES ('person', ?, ?, ?, ?)");
        $if = $pdo->prepare('INSERT INTO families (partner1_id, partner2_id) VALUES (?, ?)'); $ic = $pdo->prepare('INSERT INTO family_children (family_id, child_id) VALUES (?, ?)'); $k = 0;
        $une = function ($g, $an) use (&$k, $pdo, $ip, $ie, $pre, $noms, $b, $d, $mois) { $k++; $ip->execute([$pre[$k % 8 ^ ($g === 'male' ? 1 : 0)], $noms[intdiv($k, 2) % 8], $g]); $i = (int) $pdo->lastInsertId(); $ie->execute([$i, $b, (10 + $k % 19) . ' ' . $mois[$k % 6] . " $an", $an]); $mort = $an + 60; $ie->execute([$i, $d, (11 + ($k * 7) % 18) . ' ' . $mois[($k + 3) % 6] . " $mort", $mort]); return $i; };
        $monte = function ($enfant, $n, $an) use (&$monte, $une, $if, $ic, $pdo) { if ($n > 8) return; $h = $une('male', $an - 28); $f = $une('female', $an - 25); $if->execute([$h, $f]); $ic->execute([(int) $pdo->lastInsertId(), $enfant]); $monte($h, $n + 1, $an - 28); $monte($f, $n + 1, $an - 25); };
        $monte($une('male', 1950), 1, 1950);
    }`;
let ok = 0, ko = 0;
const t = async (nom, f) => { try { await f(); ok++; console.log('  ✓ ' + nom); } catch (e) { ko++; console.log('  ✗ ' + nom + '\n      ' + String(e.message).split('\n').slice(0, 6).join('\n      ')); } };

(async () => {
    const B = await R.start({base: 'vide', w: 1440, h: 960, seed: SEED}), p = B.page;
    try {
        await p.evaluate(() => localStorage.setItem('lcnda-offsite-warned', new Date().toISOString().slice(0, 10)));
        const ouvre = async (n, qui = 1) => { await p.evaluate(([i, g]) => { Object.assign(window.LCNDA_APP.state, {currentPersonId: i, graphMode: 'fan', graphTab: 'types', graphDepth: g, graphZoom: 1}); return window.LCNDA_APP.setModule('graphiques'); }, [qui, n]); await p.waitForSelector('#workspace .fan-chart-radial svg'); await B.quiet(500); };
        /** chaque texte, ses quatre coins : dans le même secteur et le même anneau que sa part ? */
        const lis = () => p.evaluate(() => {
            const svg = document.querySelector('#workspace .fan-chart-radial svg'), c0 = svg.viewBox.baseVal.width / 2, pol = ([x, y]) => ({r: Math.hypot(x - c0, y - c0), a: (Math.atan2(y - c0, x - c0) * 180 / Math.PI + 810) % 360});
            const parts = [...svg.querySelectorAll('path.fan-wedge')].map(w => { const n = w.getAttribute('d').match(/-?[\d.]+/g).map(Number), i = pol([n[0], n[1]]), a = pol([n[2], n[3]]), z = pol([n[9], n[10]]); return {inner: i.r, outer: a.r, a: a.a, large: (z.a - a.a + 360) % 360, bulle: w.querySelector('title').textContent, textes: []}; });
            const dehors = []; let min = 99;
            for (const g of svg.querySelectorAll('.fan-label')) {
                const M = svg.getCTM().inverse().multiply(g.getCTM());
                for (const x of g.querySelectorAll('text')) {
                    const b = x.getBBox(), s = parseFloat(getComputedStyle(x).fontSize), h = s * .74, y = b.y + b.height * .8 - h; min = Math.min(min, s);
                    const coins = [[b.x, y], [b.x + b.width, y], [b.x, y + h], [b.x + b.width, y + h]].map(([u, v]) => { const q = svg.createSVGPoint(); q.x = u; q.y = v; const w = q.matrixTransform(M); return [w.x, w.y]; });
                    const m = pol([0, 1].map(i => coins.reduce((k, q) => k + q[i], 0) / 4)), part = parts.find(w => m.r >= w.inner - 1 && m.r <= w.outer + 1 && (m.a - w.a + 360) % 360 <= w.large);
                    if (!part) { dehors.push(x.textContent); continue; }
                    part.textes.push(x.textContent); if (coins.some(q => { const k = pol(q); return k.r < part.inner - .5 || k.r > part.outer + .5 || (k.a - part.a + 360) % 360 > part.large; })) dehors.push(x.textContent);
                }
            }
            return {parts: parts.map(({bulle, textes}) => ({bulle, textes})), dehors, min};
        });
        const image = async n => { if (process.env.VOIR) await (await p.$('#workspace .fan-chart-radial')).screenshot({path: `${process.env.VOIR}/eventail-${n}.png`}); };
        for (const [n, parts, dates] of [[4, 30, 'entières'], [5, 62, 'entières'], [6, 126, 'entières'], [7, 254, ''], [8, 510, '']]) {
            await t(`${n} générations de parents : aucun texte ne sort de sa part, aucune part sans nom`, async () => {
                await ouvre(n); const r = await lis(); await image(n);
                assert.equal(r.parts.length, parts); assert.deepEqual(r.dehors.slice(0, 5), []); assert.equal(r.parts.filter(x => !x.textes.length).length, 0); assert.ok(r.min >= 5.5, `écriture de ${r.min} px`);
                // jamais un nom ou une date coupés : les lignes mises bout à bout redisent la bulle
                if (dates) for (const x of r.parts) assert.equal(x.textes.join(' '), x.bulle.replace(' — ', ' '));
            });
        }
        await t('le disque du milieu : aucun coin de ligne ne touche le cercle, le nom et les dates se suivent', async () => {
            const r = await p.evaluate(() => { const c = document.querySelector('#workspace .fan-center').getBoundingClientRect(), x = c.left + c.width / 2, y = c.top + c.height / 2, d = document.querySelector('#workspace .fan-center-label'), w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT); let loin = 0; for (let n = w.nextNode(); n; n = w.nextNode()) { const q = document.createRange(); q.selectNode(n); if (n.data.trim()) for (const b of q.getClientRects()) for (const u of [b.left, b.right]) for (const v of [b.top, b.bottom]) loin = Math.max(loin, Math.hypot(u - x, v - y)); } const [a, b] = [...d.children].map(e => e.getBoundingClientRect()); return {reste: Math.round(c.width / 2 - loin), entre: Math.round(b.top - a.bottom)}; });
            assert.ok(r.reste >= 2, JSON.stringify(r)); assert.ok(r.entre >= 0 && r.entre <= 14, JSON.stringify(r));
        });
        await t('« vers 1865 » reste « vers 1865 » dans une part étroite, une date entière y devient son année', async () => {
            await B.sql("UPDATE events SET date_text = 'vers ' || year WHERE event_type_id IN (SELECT id FROM event_types WHERE gedcom_tag = 'BIRT')"); await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf);
            await ouvre(7); const r = (await lis()).parts.slice(-1)[0].textes; assert.match(r.join(' '), /vers \d{4} — \d{4}$/);
        });
        await t('un clic sur une part recentre l’éventail, et la barre nomme la nouvelle personne', async () => {
            await p.evaluate(() => { location.hash = '#personnes/1'; }); await B.quiet(700); await ouvre(4);
            const nom = await p.evaluate(() => { const w = document.querySelector('#workspace path.fan-wedge'); w.dispatchEvent(new MouseEvent('click', {bubbles: true})); return w.querySelector('title').textContent.split(' — ')[0]; });
            await p.waitForFunction(n => document.querySelector('#workspace .fan-center title')?.textContent.startsWith(n), nom); assert.equal((await p.textContent('#workspace .gp-who')).trim(), nom);
        });
        // chaque nom et chaque date, sur la couleur de sa case : contraste mesuré comme dans les règles d'accessibilité (4,5 au moins)
        const contraste = () => p.evaluate(() => {
            const c = document.createElement('canvas').getContext('2d', {willReadFrequently: true}), rgb = (v, a = 1, f = null) => { c.globalAlpha = 1; c.fillStyle = '#000'; c.fillStyle = v; c.fillRect(0, 0, 1, 1); const x = [...c.getImageData(0, 0, 1, 1).data].slice(0, 3); return f ? x.map((n, i) => n * a + f[i] * (1 - a)) : x; };
            const lum = x => x.map(n => (n /= 255) <= .03928 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4).reduce((s, n, i) => s + n * [.2126, .7152, .0722][i], 0), ecart = (x, y) => { const [h, b] = [lum(x), lum(y)].sort((m, n) => n - m); return (h + .05) / (b + .05); };
            const S = document.querySelector('#workspace .fan-chart-radial'), out = {pire: 99, cases: new Set()};
            const voit = (texte, couleur, opacite, genre) => { const fond = rgb(getComputedStyle(S.querySelector(`.fan-wedge.gender-${genre}`)).fill); out.cases.add(fond.join()); const e = ecart(rgb(couleur, opacite, fond), fond); if (e < out.pire) { out.pire = e; out.quoi = texte; } };
            for (const g of S.querySelectorAll('.fan-label')) for (const x of g.querySelectorAll('text')) { const s = getComputedStyle(x); voit(x.textContent, s.fill, Number(s.fillOpacity), g.getAttribute('class').match(/gender-(\w+)/)[1]); }
            const m = S.querySelector('.fan-center-label'), gm = S.querySelector('.fan-center').getAttribute('class').match(/gender-(\w+)/)[1]; for (const x of m.querySelectorAll('strong, small, [class*="td-"]')) if (!x.children.length && x.textContent.trim()) { const s = getComputedStyle(x); voit(x.textContent, s.color, Number(s.opacity), gm); }
            return {pire: Math.round(out.pire * 10) / 10, quoi: out.quoi, cases: [...out.cases]};
        });
        const couleurs = v => p.evaluate(v => { if (v) localStorage.setItem('genealogie-gender-colors', JSON.stringify(v)); else localStorage.removeItem('genealogie-gender-colors'); }, v);
        const miens = {male: {bg: '#cfe2ff', text: '#0b2545'}, female: {bg: '#5b1a36', text: '#ffe9f1'}, unknown: {bg: '#ffffff', text: '#000000'}};
        for (const theme of ['light', 'dark']) for (const [nom, v] of [['les couleurs de départ', null], ['des couleurs choisies', miens]]) {
            await t(`thème ${theme === 'dark' ? 'sombre' : 'clair'}, ${nom} : chaque nom se lit sur sa case`, async () => {
                await couleurs(v); await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf);
                await p.evaluate(m => { const A = LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: m === 'dark' ? 'dark' : 'default'})); A.applyDesign(); }, theme);
                await ouvre(5); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme || 'light'), theme); await image(`${theme}-${v ? 'choisies' : 'depart'}`);
                const r = await contraste(); assert.ok(r.pire >= 4.5, `${r.pire} : ${r.quoi}`); if (v) assert.ok(r.cases.includes('207,226,255') && r.cases.includes('91,26,54'), r.cases.join(' ')); else assert.equal(r.cases.length, 1);
            });
        }
        await couleurs(null);
        const err = B.take().filter(x => !/agent-proxy|openstreetmap/.test(String(x))); await t('aucune erreur dans la page', async () => assert.deepEqual(err, []));
    } finally { await B.stop(); }
    console.log(ko ? `${ok} ✓ · ${ko} ✗` : `${ok} ✓ — tout est bon`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
