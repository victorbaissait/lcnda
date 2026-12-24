'use strict';
/**
 * 💬 La bulle des plans « vus d'en haut » (heritage-diagram-bulle.js : planOf ; heritage-diagram-theme-survol.js : le survol et la page web).
 *     node tests/test-diagrammes-haut-bulle.js        (NO_BROWSER=1 : la première partie seulement ; SHOTS=dossier : des images)
 *  Un plan n'a pas d'info-bulle dans son dessin : ses morceaux ont un nom (data-pn). La bulle dit ce que le TABLEAU sait de ce morceau.
 *  1. sans navigateur, sur l'exemple de chaque plan : assez de morceaux parlent ; un arbre, une rivière, le plateau ne disent rien ;
 *     deux personnes du même nom ne sont pas confondues ; plusieurs lignes du même morceau s'additionnent ; aucun « undefined » ni « NaN » ;
 *  2. dans l'app : un clic ouvre la bulle, Échap la ferme, Tab s'arrête une fois par ligne du tableau ; au téléphone elle tient dans l'écran ;
 *     la page web exportée ne dit que des nombres : jamais un nom ni une date qui ne sont que dans le tableau.
 */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), H = require('./lib/diagrammes-haut.js');
const JS = path.resolve(__dirname, '../assets/js'), SHOTS = process.env.SHOTS || '';
let ok = 0, ko = 0; const t = async (nom, f) => { try { await f(); ok++; console.log('✓', nom); } catch (e) { ko++; console.log('✗', nom, '\n  ', String(e?.stack || e).split('\n').slice(0, 5).join('\n   ')); } };
const LOTS = {a: ['vhpays', 'vhfamille', 'vhrelief'], c: ['vhvillage', 'vhterres', 'vhespace', 'vhnoirblanc', 'vharbre'], d: ['vhville', 'vhchamps', 'vharchipel', 'vhforet', 'pie@irrigation'],
    e: ['vhjardin', 'vhdelta', 'vhlabyrinthe', 'vhronds', 'vhlune', 'fan@bles'], f: ['vhneige', 'vhplace', 'vhport', 'vhpartage', 'vhfouilles', 'sankey@echangeur']};
const de = s => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/** les morceaux nommés d'un dessin : [{pc, pn}] */
const morceaux = svg => [...svg.matchAll(/<[a-z]+ [^>]*data-pc="([^"]*)"[^>]*>/g)].map(m => ({pc: de(m[1]), pn: de((/data-pn="([^"]*)"/.exec(m[0]) || [])[1] || '')})).filter(x => x.pn);

(async () => {
    for (const [lot, ids] of Object.entries(LOTS)) {
        const M = H.monde({files: [`heritage-diagram-haut-${lot}-def.js`, `heritage-diagram-haut-${lot}.js`]});
        M.sb.window.addEventListener = () => {}; vm.runInContext(fs.readFileSync(path.join(JS, 'heritage-diagram-bulle.js'), 'utf8'), M.sb, {filename: 'heritage-diagram-bulle.js'});
        const B = M.ext.diagramBulle, dire = async (id, x) => { const spec = M.spec(id, x), svg = await M.dessine(spec, 900), cle = {}, P = morceaux(svg); return {spec, svg, P, say: (pn, pc = '') => B.planOf({dataset: {pn, pc}}, spec, cle)}; };
        for (const id of ids) await t(`${id} : la bulle parle du tableau, et se tait sur le décor`, async () => {
            const {spec, P, say} = await dire(id), lignes = new Set(); let n = 0;
            for (const p of P) {
                const d = say(p.pn, p.pc); if (/^(fond|tour|ombre|voisins|berge)\b/.test(p.pc)) assert.equal(d, null, `le décor « ${p.pn} » (${p.pc}) dit quelque chose : ${d?.title}`); if (!d) continue; n++; lignes.add(d.row);
                assert.ok(d.title && d.title.length < 200, `titre de « ${p.pn} »`); assert.ok(Array.isArray(d.facts) && d.facts.length <= 12);
                for (const [l, v] of d.facts) assert.doesNotMatch(`${l} ${v}`, /undefined|NaN|null|\[object|\{n\}/, `« ${p.pn} » : ${l} = ${v}`);
                for (const [l, v] of d.facts) { assert.notEqual(String(v).trim(), '', `« ${p.pn} » : ${l} est vide`); assert.doesNotMatch(l, /^(Couleur|Latitude|Longitude|Contour)/, `« ${p.pn} » montre une colonne technique : ${l}`); }
            }
            const total = (spec.rows || []).length; assert.ok(lignes.size >= Math.min(3, total), `seulement ${lignes.size} lignes du tableau sur ${total} (${n} morceaux)`);
        });
        if (lot === 'd') {
            await t('vhforet : deux personnes du même nom, chacune ses dates', async () => {
                const {spec, P, say} = await dire('vhforet'), par = new Map(); spec.rows.forEach(r => par.set(r.name, (par.get(r.name) || 0) + 1));
                const doubles = P.filter(p => p.pc.startsWith('arbre:') && (par.get(p.pn.replace(/ \([^)]*\)$/, '')) || 0) > 1 && /\(\d{4}–\d{4}\)$/.test(p.pn)); assert.ok(doubles.length >= 4, `l’exemple a des homonymes (${doubles.length})`);
                for (const p of doubles) { const [, a, b] = /\((\d{4})–(\d{4})\)$/.exec(p.pn), d = say(p.pn, p.pc), v = d.facts.map(f => f[1]); const seul = spec.rows.filter(r => r.name === d.title && (String(r.born) === a || String(r.died) === b)); if (seul.length === 1) assert.ok(v.includes(a) && v.includes(b), `« ${p.pn} » → ${JSON.stringify(d.facts)}`); }
            });
            await t('vhville : deux personnes du même nom, chacune sa maison (le numéro Sosa du morceau)', async () => {
                const {spec, P, say} = await dire('vhville'), deux = spec.rows.filter(r => spec.rows.some(x => x !== r && x.name === r.name)); assert.ok(deux.length >= 4, 'l’exemple a des homonymes');
                for (const r of deux) { const p = P.find(x => x.pc.startsWith(`maison:${r.sosa}-`)); assert.ok(p, `la maison du n° ${r.sosa}`); assert.equal(say(p.pn, p.pc).row, r); }
            });
            await t('vharchipel : les mariages entre deux îles s’additionnent ; l’île ne compte que les siens', async () => {
                const {spec, say} = await dire('vharchipel'), [a, b] = [spec.links[0].a, spec.links[0].b], L = spec.links.filter(r => (r.a === a && r.b === b) || (r.a === b && r.b === a)), somme = L.reduce((s, r) => s + Number(r.n || 1), 0);
                const d = say(`${a} – ${b} : ${somme} mariages`, 'bateau:0'); assert.equal(d.title, `${a} – ${b}`); assert.equal(d.value, somme); assert.ok(d.facts.some(f => f[1] === String(somme)), JSON.stringify(d.facts));
                assert.equal(say(`${b} – ${a}`).value, somme, 'dans l’autre sens aussi'); const ile = spec.rows.find(r => r.name === a); assert.equal(say(a, 'ile:0').value, Number(ile.n)); assert.equal(say(`Le port de ${a}`).title, a);
            });
            await t('vhchamps : la haie entre deux champs n’est pas un des deux champs', async () => { const {spec, say} = await dire('vhchamps'); assert.equal(say(`${spec.rows[0].name} et ${spec.rows[1].name}`, 'haie:0'), null); assert.equal(say(spec.rows[0].name).title, spec.rows[0].name); });
            await t('un choix se lit avec ses mots, une couleur ne se lit pas', async () => { const {spec, say} = await dire('vhchamps', {rows: [{name: 'Un', n: '3', crop: 'vigne', color: '#ff0000'}, {name: 'Deux', n: '2', crop: 'ble', color: ''}]}); assert.deepEqual(M.sb.window.JSON ? null : JSON.parse(JSON.stringify(say('Un').facts)), [['Nombre', '3'], ['Culture', 'Vigne']]); assert.equal(spec.rows.length, 2); });
        }
        if (lot === 'f') await t('vhfouilles : « MAZAUD 1850-1900 » est une case, « MAZAUD » toute la colonne', async () => {
            const {spec, say} = await dire('vhfouilles'), r = spec.rows[0], nom = r.branch, autre = r.year, d = say(`Le trou : ${nom} ${autre}`), c = say(nom);
            assert.equal(d.title, `${nom} ${autre}`); assert.equal(d.row, r); const L = spec.rows.filter(x => x.branch === nom); assert.ok(c.facts[0][1].startsWith(String(L.length)), JSON.stringify(c.facts)); assert.ok(c.facts.some(f => f[0] === 'Actes' && f[1] === String(L.reduce((s, x) => s + Number(x.deeds || 0), 0))), 'les actes s’additionnent');
            assert.ok(!c.facts.some(f => /Génération/.test(f[0])), 'des générations ne s’additionnent pas');
        });
    }

    /* ═════════ Dans l'app ═════════ */
    if (!process.env.NO_BROWSER) {
        const R = require('./robot-maladroit.js'); const ouvre = async (p, kind, x = {}) => {
            await p.evaluate(({kind, x}) => { const K = window.LCNDA_EXT.diagramRender.KINDS[kind], s = K.sample(); void window.LCNDA_EXT.openDiagramEditor(null, {spec: {kind, ...s, ...x, o: {...(s.o || {}), ...(x.o || {})}}, name: 'Essai'}); }, {kind, x});
            await p.waitForFunction(() => document.querySelectorAll('.h-dg-dlg [data-dg-preview] svg[data-plat="1"] [data-bl-k]').length > 2, null, {timeout: 40000}); };
        const vise = (p, role) => p.evaluate(role => { for (const g of document.querySelectorAll(`.h-dg-dlg [data-dg-preview] svg [data-pc^="${role}:"]`)) { const r = g.getBoundingClientRect(); for (const [u, v] of [[.5, .5], [.3, .6], [.6, .3]]) { const x = r.x + r.width * u, y = r.y + r.height * v, e = document.elementFromPoint(x, y); if (e && g.contains(e)) return {x, y, pn: g.dataset.pn}; } } return null; }, role);
        const ferme = p => p.evaluate(() => document.querySelectorAll('.h-dg-dlg').forEach(d => { d.close?.(); d.remove(); }));
        for (const [w, h, dark] of [[1440, 900, false], [390, 844, true]]) {
            const B = await R.start({base: 'famille', w, h, dark, lang: 'fr', context: {hasTouch: w < 600}}), p = B.page, errs = []; p.on('pageerror', e => errs.push(e.message));
            try {
                await p.waitForFunction(() => window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT.vuHaut && window.LCNDA_EXT.diagramBulle?.planOf && window.LCNDA_APP?.state?.csrf, null, {timeout: 60000});
                await t(`${w} px : un clic sur une maison ouvre la bulle, qui tient dans l’écran ; Échap la ferme`, async () => {
                    await ouvre(p, 'vhville'); await p.evaluate(() => document.querySelector('.h-dg-dlg [data-dg-preview]').scrollIntoView({block: 'center'})); await p.waitForTimeout(300); const q = await vise(p, 'maison'); assert.ok(q, 'une maison se touche'); await p.mouse.click(q.x, q.y); await p.waitForSelector('.h-bl .h-bl-facts', {timeout: 5000}); if (SHOTS) await p.screenshot({path: path.join(SHOTS, `bulle-${w}.png`)});
                    const d = await p.evaluate(() => { const b = document.querySelector('.h-bl'), r = b.getBoundingClientRect(); return {t: b.querySelector('.h-bl-t').textContent, f: [...b.querySelectorAll('.h-bl-facts dt')].map(x => x.textContent), in: r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, sc: b.scrollWidth <= b.clientWidth + 1}; });
                    assert.equal(d.t, q.pn.replace(/ \([^)]*\)$/, '')); assert.ok(d.f.includes('Enfants'), d.f.join(', ')); assert.ok(d.in, 'la bulle sort de l’écran'); assert.ok(d.sc, 'la bulle déborde');
                    await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('.h-bl')); assert.ok(await p.evaluate(() => !!document.querySelector('.h-dg-dlg')), 'l’éditeur reste ouvert');
                });
                if (w > 1000) {
                    await t('Tab : un arrêt par ligne du tableau, avec ce qu’elle dit ; la rivière n’en est pas un', async () => {
                        const d = await p.evaluate(() => { const l = [...document.querySelectorAll('.h-dg-dlg [data-dg-preview] svg [data-pc][tabindex]')]; return {n: l.length, noms: l.map(e => e.getAttribute('aria-label')), roles: [...new Set(l.map(e => e.dataset.pc.split(':')[0]))]}; });
                        assert.equal(d.n, 27, d.roles.join(', ')); assert.ok(d.noms.every(x => x.length > 6 && !/undefined|NaN/.test(x))); assert.ok(d.noms.some(x => /, Enfants : \d/.test(x)), d.noms[0]); assert.ok(!d.roles.includes('riviere') && !d.roles.includes('fond'));
                    });
                    await ferme(p);
                    await t('irrigation : une part dit son nombre et sa part de SON rond (« Ussel — Laboureurs », 65 sur 142)', async () => {
                        const x = await p.evaluate(() => { const q = window.LCNDA_EXT.diagramRender.KINDS.pie.presets.find(y => y.id === 'vh-irrigation'), s = q.sample(); return {o: s.o, series: s.series, rows: s.rows}; });
                        await ouvre(p, 'pie', x); await p.evaluate(() => document.querySelector('.h-dg-dlg [data-dg-preview]').scrollIntoView({block: 'center'})); await p.waitForTimeout(300); const q = await vise(p, 'part'); assert.ok(q, 'une part se touche'); await p.mouse.click(q.x, q.y); await p.waitForSelector('.h-bl .h-bl-t', {timeout: 5000});
                        const [lieu, quoi] = q.pn.includes(', ') ? q.pn.split(', ') : q.pn.split(' : '), r = x.rows.find(y => y.label === `${lieu} : ${quoi}`), tot = x.rows.filter(y => y.label.startsWith(`${lieu} : `)).reduce((a, y) => a + Number(y.s0), 0); assert.ok(r, `${q.pn} est dans le tableau`);
                        const b = await p.evaluate(() => { const e = document.querySelector('.h-bl'); return {t: e.querySelector('.h-bl-t').textContent.trim(), tout: e.textContent.replace(/\s+/g, ' ')}; });
                        assert.equal(b.t, `${lieu} — ${quoi}`); assert.ok(b.tout.includes(String(r.s0)), b.tout); const pc = Number(r.s0) / tot * 100; if (/%/.test(b.tout)) assert.ok(new RegExp(`${Math.floor(pc)}|${Math.round(pc)}`).test(b.tout), `${b.tout} (attendu ${pc.toFixed(1)} %)`);
                    });
                    await ferme(p);
                    await t('la page web : des nombres seulement, aucun nom caché dans le tableau', async () => {
                        const d = await p.evaluate(async () => { const E = window.LCNDA_EXT, fait = async (kind, rows) => { const s = E.diagramRender.KINDS[kind].sample(), spec = {kind, ...s, ...(rows ? {rows: rows(s.rows)} : {})}; let svg = ''; for (let i = 0; i < 200; i++) { svg = E.diagramRender.svg(spec, 900); if (!/data-geo-wait=/.test(svg)) break; await new Promise(r => setTimeout(r, 60)); } return {html: E.diagramTheme.buildPage(svg, spec, {name: 'x'}), svg}; };
                            await E.diagramTard.attendre('vharchipel'); await E.diagramTard.attendre('vhforet');
                            const a = await fait('vharchipel'), f = await fait('vhforet', r => r.map((x, i) => (i ? x : {...x, name: 'Zénaïde MONTREDON', job: 'rebouteuse cachée'}))); return {tips: [...a.html.matchAll(/data-tip="([^"]*)"/g)].map(m => m[1]), foret: f.html, dit: />[^<]*Zénaïde/.test(f.svg)}; });
                        assert.ok(d.tips.some(x => /^MAZAUD : \d+$/.test(x)), d.tips.slice(0, 5).join(' | ')); assert.ok(!d.foret.includes('rebouteuse'), 'un métier du tableau est parti dans la page'); if (!d.dit) assert.ok(!d.foret.includes('Zénaïde'), 'un nom qui n’est pas écrit sur le dessin est parti dans la page'); assert.ok(!/data-p[cn]=/.test(d.foret), 'les noms des morceaux sont retirés');
                    });
                }
                await t(`${w} px : aucune erreur dans la page`, async () => assert.deepEqual(errs, []));
            } finally { await B.stop(); }
        }
    }
    console.log(ko ? `\n${ko} échec(s), ${ok} bons` : `\nTout est bon (${ok}).`); process.exit(ko ? 1 : 0);
})();
