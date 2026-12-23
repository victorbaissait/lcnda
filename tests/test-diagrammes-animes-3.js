'use strict';
/**
 * 🎬 Diagrammes animés, propositions 21 (un diagramme devient un autre) et 22 (l'entrée en scène de toutes les sortes) :
 * assets/js/heritage-diagram-anime-tous.js, chargé avec tous les fichiers de diagrammes et du Studio, comme dans index.php.
 *     node tests/test-diagrammes-animes-3.js        (NO_BROWSER=1 : sans navigateur ; ANIME_SHOTS=<dossier> : captures)
 */
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');
const root = path.resolve(__dirname, '..'), src = f => fs.readFileSync(path.join(root, f), 'utf8');
let failed = 0, n = 0;
const t = async (name, fn) => { try { const x = await fn(); n++; console.log('✓', name + (typeof x === 'string' ? ' — ' + x : '')); } catch (e) { failed++; console.error('✗', name, '\n ', String(e && e.stack || e).slice(0, 1800)); } };

const files = [...src('index.php').matchAll(/assets\/js\/((?:heritage-(?:diagram|anim)|app-course)[^"?]*\.js)/g)].map(m => m[1]), errs = [], asked = [];
const el = () => ({style: {}, dataset: {}, classList: {add() {}, remove() {}, toggle() {}, contains: () => false}, appendChild() {}, append() {}, setAttribute() {}, removeAttribute() {}, getAttribute: () => null, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getContext: () => null, closest: () => null, remove() {}, insertAdjacentHTML() {}});
const sb = {window: {}, console: {log() {}, warn() {}, info() {}, error(e) { errs.push(String(e && e.stack || e).slice(0, 400)); }}, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, performance, Intl, TextDecoder, TextEncoder, Blob, URL, Response, ReadableStream, DecompressionStream, CSS: {escape: s => s},
    MutationObserver: class { observe() {} disconnect() {} }, IntersectionObserver: class { observe() {} disconnect() {} },
    // les fonds de carte de l'app, lus sur le disque ; tout le reste ne répond pas
    fetch: async url => { const u = String(url).split('?')[0].replace(/^\.?\//, ''), f = path.join(root, u); if (!u.startsWith('assets/') || !fs.existsSync(f)) { asked.push(String(url)); return new Promise(() => {}); } const b = fs.readFileSync(f); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), text: async () => b.toString('utf8'), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length), blob: async () => new Blob([b]), body: null}; },
    localStorage: {getItem: () => null, setItem() {}, removeItem() {}}, matchMedia: () => ({matches: false, addEventListener() {}}),
    document: {addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, createElement: el, head: el(), body: el(), documentElement: el()}};
Object.assign(sb.window, {document: sb.document, fetch: sb.fetch, localStorage: sb.localStorage, addEventListener() {}, removeEventListener() {}, matchMedia: sb.matchMedia, IntersectionObserver: sb.IntersectionObserver, LCNDA_APP: {state: {bootstrap: {startPersonId: 1}}, api: async a => (a === 'diagram_lot17' ? {living: [7], private: []} : {})}});
vm.createContext(sb);
for (const f of files) { try { vm.runInContext(src('assets/js/' + f), sb, {filename: f}); } catch (e) { if (!/location is not defined/.test(e.message)) throw e; } }
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, K = R.KINDS, A = ext.diagramAnime, J = v => JSON.parse(JSON.stringify(v)), base = R.svg._anime;
const wait = ms => new Promise(r => setTimeout(r, ms));
/** le même dessin ? Les identifiants internes (dgs12, hb3f…) changent à chaque dessin : ils doivent seulement se répondre un pour un */
const same = (a, b) => { if (a === b) return true; const x = a.split(/([\w-]+)/), y = b.split(/([\w-]+)/); if (x.length !== y.length) return false; const m = new Map(), r = new Map();
    for (let i = 0; i < x.length; i++) { if (x[i] === y[i]) continue; if (!/^[a-z][\w-]*$/i.test(x[i]) || !/^[a-z][\w-]*$/i.test(y[i])) return false; if ((m.has(x[i]) && m.get(x[i]) !== y[i]) || (r.has(y[i]) && r.get(y[i]) !== x[i])) return false; m.set(x[i], y[i]); r.set(y[i], x[i]); } return m.size < 200; };
const mk = async k => { let s = {kind: k, ...J(K[k].sample())}; s.o = s.o || {}; if (K[k].resolve) { const r = await Promise.race([Promise.resolve(K[k].resolve(s, {})).catch(() => null), wait(6000)]); if (r && r.kind) s = r; } return s; };
const T5 = {rows: [['Corrèze', 40], ['Côtes-d’Armor', 30], ['Creuse', 22], ['Cantal', 12], ['Dordogne', 9]].map(([label, s0]) => ({label, s0})), series: [{name: 'Naissances'}]};
const tab = (kind, o = {}) => ({kind, ...J(T5), o: {title: 'Naissances (exemple inventé)', ...o}});
const bad = svg => /NaN|Infinity|undefined/.test(svg.replace(/<text[\s\S]*?<\/text>|<title>[^<]*|<desc>[^<]*|aria-label="[^"]*"/g, ''));
const box = svg => svg.match(/viewBox="([^"]+)"/)[1];

const nodePart = async () => {
    await t('chargé après les sortes et les autres films ; le dessin commun est enveloppé une seule fois', () => {
        const i = files.indexOf('heritage-diagram-anime-tous.js'); assert.ok(i > 0); for (const f of ['heritage-diagram-perso-plus3.js', 'heritage-diagram-description.js', 'heritage-diagram-theme-survol.js', 'heritage-diagram-course-mouvement.js', 'heritage-diagram-anime-construit.js']) assert.ok(files.indexOf(f) >= 0 && files.indexOf(f) < i, f);
        assert.equal(typeof base, 'function'); assert.equal(base._anime, undefined); A.install(); assert.equal(R.svg._anime, base); assert.match(src('index.php'), /diagrammes-animes\.css\?v=/);
    });
    const kinds = Object.keys(K), specs = {};
    for (const k of kinds) specs[k] = await mk(k);
    kinds.forEach(k => { try { base(specs[k]); } catch (_) {} }); await wait(3000); // ce qui se charge pendant le premier dessin
    await t('22. TOUTES les sortes, 4 entrées, 6 instants : sans erreur, et l’image finale est celle d’aujourd’hui', () => {
        const only = process.env.KINDS ? process.env.KINDS.split(',') : kinds, wrong = [], still = [], diff = [], quietK = new Set(); let frames = 0;
        for (const k of only) { const s = specs[k], now = base(s), was = JSON.stringify(s), e0 = errs.length;
            // réglée mais pas jouée : l'image fixe ne change pas
            if (!same(R.svg({...s, o: {...s.o, entree: {how: 'grow'}, devient: {list: [{kind: 'pie'}]}}}), now)) still.push(k);
            for (const how of A.HOWS) { const im = [0, .05, .3, .5, .8, .99].map(q => R.svg({...s, o: {...s.o, entree: {how}, __ent: q}})), last = R.svg({...s, o: {...s.o, entree: {how}, __ent: 1}}); frames += 7;
                if (!same(last, now)) diff.push(k + ':' + how);
                im.forEach((x, i) => { if (!/^<svg[\s\S]*<\/svg>$/.test(x) || (bad(x) && !bad(now)) || box(x) !== box(now)) wrong.push(`${k}:${how}:${i}`); });
                if (new Set(im).size < 4) quietK.add(k); }
            if (JSON.stringify(s) !== was) wrong.push(k + ' : réglages modifiés'); if (errs.length > e0) wrong.push(k + ' : ' + errs[e0]); }
        assert.deepEqual(still, []); assert.deepEqual(diff, []); assert.deepEqual(wrong, []); assert.ok(process.env.KINDS || only.length >= 400, only.length); assert.ok(quietK.size <= 6, [...quietK].join());
        return `${only.length} sortes, ${frames} images${quietK.size ? ` ; presque immobiles (exemple vide) : ${[...quietK].join(', ')}` : ''}`;
    });
    await t('22. une image se calcule seule, dans n’importe quel ordre ; les barres poussent du pied, « un par un » suit l’ordre', () => {
        const s = tab('columns', {entree: {how: 'grow'}}), at = q => R.svg({...s, o: {...s.o, __ent: q}}), q = [.1, .4, .7, .9], one = q.map(at); for (let i = 0; i < 9; i++) at(i / 9); assert.ok(q.slice().reverse().map(at).reverse().every((x, i) => same(x, one[i])));
        const f = R.svg({...s, o: {...s.o, entree: {how: 'one'}, __ent: .45}}); const seen = T5.rows.map(r => f.includes(`<title>${r.label}`)); assert.equal(seen[0], true); assert.equal(seen[4], false);
        const g = R.svg({...s, o: {...s.o, entree: {how: 'one', order: 'rev'}, __ent: .45}}); assert.equal(g.includes('<title>Dordogne'), true); assert.equal(g.includes('<title>Corrèze'), false);
    });
    await t('21. barres → anneau → carte à symboles → départements : chaque élément voyage et garde sa couleur', async () => {
        const s = await A.ready(tab('columns', {devient: {list: [{kind: 'donut'}, {kind: 'bubblemap'}, {kind: 'choropleth'}]}})), C = A.chain(s); assert.equal(C.legs.length, 3);
        C.legs.forEach((l, i) => { assert.ok(l.ok, i + ' ' + A.whyText(l.check)); assert.equal(l.flights, 5); });
        const mid = C.legs.map(l => l.frame(.5)); mid.forEach(m => { assert.ok(!bad(m)); assert.equal(box(m), `0 0 ${C.W} ${C.H}`); });
        const cols = m => new Set([...m.matchAll(/(?:fill="|fill:)(#[0-9a-f]{6})/gi)].map(x => x[1].toLowerCase())), all = mid.map(cols), common = [...all[0]].filter(c => all.every(x => x.has(c))); assert.ok(common.length >= 5, 'couleurs communes : ' + common.join());
        const again = C.legs[0].frame(.5); C.legs[0].frame(.9); assert.equal(C.legs[0].frame(.5), again);
    });
    await t('21. mêmes données exigées : sinon l’explication est juste, et le passage se fait en fondu', async () => {
        const a = tab('columns'), c = A.check(a, tab('pie')); assert.equal(c.ok, true); assert.match(c.text, /5 sur 5/);
        const v = tab('pie'); v.rows[1].s0 = 31; const cv = A.check(a, v); assert.deepEqual([cv.ok, cv.why, cv.n], [false, 'values', 1]); assert.match(cv.text, /Côtes-d’Armor/);
        const w = tab('pie'); w.rows.forEach((r, i) => { r.label = 'Autre ' + i; }); const cw = A.check(a, w); assert.deepEqual([cw.ok, cw.why, cw.n], [false, 'names', 0]);
        assert.equal(A.check(a, await mk('butterfly')).why, 'data');
        const s = {...tab('columns', {devient: {list: [{id: 12, name: 'Autre'}]}})}, I = ext.diagramsInternals, old = [I.get, I.resolveLive]; I.get = async () => ({id: 12, kind: 'pie', spec: w}); I.resolveLive = async x => x;
        try { const r = await A.ready(s), C = A.chain(r); assert.equal(C.legs[0].ok, false); const f = C.legs[0].frame(.5); assert.ok(!bad(f) && /opacity/.test(f)); assert.ok(!JSON.stringify(r).includes('Autre 0'), 'le diagramme d’arrivée ne s’enregistre pas');
            I.get = async () => null; const r0 = await A.ready(s); assert.equal(A.chain(r0).legs.length, 0); assert.equal(A.film(r0), null); } finally { [I.get, I.resolveLive] = old; }
    });
    await t('21. toutes les formes proposées se dessinent, voyagent ou s’expliquent', async () => {
        const s = tab('columns'), L = A.targets(s); assert.ok(L.length >= 12, L.length); let fly = 0; const why = [];
        for (const k of L) { const r = await A.ready({...s, o: {...s.o, devient: {list: [{kind: k}]}}}), C = A.chain(r); assert.equal(C.legs.length, 1, k); const l = C.legs[0]; [0, .3, .5, .8, 1].forEach(q => { const f = l.frame(q); assert.ok(/^<svg[\s\S]*<\/svg>$/.test(f) && !bad(f), k + ' ' + q); }); if (l.ok) fly++; else { assert.ok(l.check.why, k); why.push(k); } }
        assert.ok(fly >= L.length / 2, `${fly} / ${L.length}`); return `${fly} voyages sur ${L.length} formes ; en fondu : ${why.join(', ')}`;
    });
    await t('le film : entrée, puis années ou construction, puis transformations ; une seule taille d’image', async () => {
        assert.equal(A.film(tab('columns')), null);
        const s = await A.ready(tab('columns', {entree: {how: 'one', dur: 3}, devient: {list: [{kind: 'pie'}], hold: 1, dur: 2}})), F = A.film(s); assert.deepEqual(J(F.segs.map(g => g.kind)), ['enter', 'hold', 'morph']); assert.equal(F.dur, 6); assert.equal(F.still, 3);
        assert.equal(new Set([0, 1.5, 3, 5, 6].map(q => box(F.svg(q)))).size, 1);
        const b = A.film({...specs.butterfly, o: {...specs.butterfly.o, entree: {how: 'fade'}}}); assert.deepEqual(J(b.segs.map(g => g.kind)), ['enter', 'inner']); assert.deepEqual(J(A.film({...specs.butterfly, o: {...specs.butterfly.o, entree: {how: 'fade', years: false}}}).segs.map(g => g.kind)), ['enter']); // l'entrée, puis la construction si on la garde
        const y = A.film({...specs.lexis, o: {...specs.lexis.o, entree: {how: 'draw'}}}); assert.deepEqual(J(y.segs.map(g => g.kind)), ['enter', 'inner']); assert.match(y.label(y.dur), /\d{4}/);
        for (const F2 of [b, y]) for (const q of [0, .3, .6, 1]) assert.ok(!bad(F2.svg(q * F2.dur)));
        const c = Object.keys(K).find(k => ext.courseMouvement?.on?.(specs[k])); if (c) assert.equal(A.film({...specs[c], o: {...specs[c].o, entree: {how: 'fade'}}}), null, 'une course garde son film');
    });
    await t('🎞 le Studio : un réglage qui avance seul ; l’entrée choisie pour la scène ; la dernière image est le dessin', () => {
        const AR = ext.animRender, s = tab('columns', {entree: {how: 'grow', dur: 2}}); assert.equal(AR.animParamsOf(tab('columns')).length, 0);
        const P = AR.animParamsOf(s).find(p => p.key === '__film'); assert.ok(P); assert.equal(P.auto.perSecond, .5);
        assert.ok(same(R.svg(P.apply(s, 1)), base(tab('columns')))); assert.ok(!same(R.svg(P.apply(s, .4)), base(s))); assert.equal(AR.paramValues({spec: s}, 0, 1).__film, .5);
        assert.equal(AR.sceneParamsOf({type: 'diagram', spec: tab('columns'), entree: {how: 'one'}}).length, 1); assert.equal(AR.sceneParamsOf({type: 'diagram', spec: s, entree: {how: 'none'}}).length, 0);
        assert.ok(A.sceneParams(s).dur >= 4); assert.ok(A.sceneParams(specs.butterfly).params?.avance, 'la construction reste'); { const q = A.sceneParams({...specs.butterfly, o: {...specs.butterfly.o, entree: {how: 'fade', dur: 2}}}); assert.equal(q.params.avance[0].v, 0); assert.ok(q.params.avance[0].t * q.dur >= 1.9 && q.params.avance[1].t < 1); }
        for (const k of kinds) assert.ok(AR.animParamsOf({...specs[k], o: {...specs[k].o, entree: {how: 'fade'}}}).some(p => p.key === '__film') || ext.courseMouvement?.on?.(specs[k]), k);
    });
    await t('ce qui sort : relu pour partager, les vivants ni nommés ni comptés, même dans le diagramme d’arrivée', async () => {
        const I = ext.diagramsInternals, old = [I.get, I.resolveLive], seen = [], L = {rows: [{label: 'Rose MAZAUD', name: 'Rose MAZAUD', s0: 4, pid: 7}, {label: 'Paul LACOMBE', name: 'Paul LACOMBE', s0: 3, pid: 2}, {label: 'Luc DURAND', name: 'Luc DURAND', s0: 2, pid: 3}], series: [{name: 'Actes'}]};
        I.get = async () => ({id: 5, kind: 'pie', spec: J(L)}); I.resolveLive = async (x, ro) => { seen.push(ro?.share); return x; };
        try { const s = await A.shared({kind: 'columns', ...J(L), o: {devient: {list: [{kind: 'donut'}, {id: 5}]}}}); assert.ok(seen.length >= 2 && seen.every(x => x === true)); const F = A.film(s); for (let i = 0; i <= 20; i++) assert.ok(!/MAZAUD/.test(F.svg(F.dur * i / 20)), String(i)); assert.match(F.svg(F.dur), /LACOMBE/); } finally { [I.get, I.resolveLive] = old; }
    });
    await t('⚙️ Personnaliser : la section est là pour toutes les sortes ; lecture seule en kiosque et pour un invité', () => {
        const x = ext.diagramPersoExtra.find(q => q.id === 'entree'); assert.ok(x); for (const k of kinds) { const h = x.html(specs[k]); assert.ok(!/undefined|NaN| on\w+="|<script/.test(h), k); }
        const h = x.html(tab('columns', {entree: {how: 'one'}, devient: {list: [{kind: 'pie'}]}})); assert.equal((h.match(/data-dgt-how/g) || []).length, 5); assert.match(h, /data-dgt-way="0"/); assert.match(h, /data-dgt-add/);
        sb.window.LCNDA_GUEST = true; try { const g = x.html(tab('columns', {entree: {how: 'one'}, devient: {list: [{kind: 'pie'}]}})); assert.ok(!/data-dgt-(add|del|out|send)/.test(g)); assert.equal((g.match(/<input|<select/g) || []).length, (g.match(/ disabled/g) || []).length); } finally { delete sb.window.LCNDA_GUEST; }
    });
    await t('rien n’est demandé à Internet', () => assert.deepEqual(asked.filter(u => /^https?:/.test(u)), []));
};

const php = [process.env.PHP_BIN, 'php', '/usr/local/bin/php', '/usr/bin/php'].filter(Boolean).find(p => spawnSync(p, ['-v'], {stdio: 'ignore'}).status === 0);
const browserPart = async () => {
    let chromium; try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({chromium} = require('playwright')); } catch (__) { /* absent */ } }
    if (!php || !chromium) { console.log('… pas de PHP ou de Playwright : partie navigateur sautée'); return; }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-dgt-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true}); spawnSync(php, ['-r', 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; db()->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(\'Jean\',\'MAZAUD\',\'male\',\'deceased\')");'], {cwd: root, env}); // une personne : sur une base vide, l'app montre l'écran du premier lancement
    const port = 20000 + Math.floor(Math.random() * 20000), base2 = `http://127.0.0.1:${port}/`, proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base2 + 'api.php?action=kiosk_state'); break; } catch (_) { await wait(100); } }
    const browser = await chromium.launch(), errors = [], SHOTS = process.env.ANIME_SHOTS, D = '.h-dg-dlg ';
    const open = async (p, s) => { await p.evaluate(x => { document.querySelectorAll('.h-dg-dlg').forEach(d => { d.close?.(); d.remove(); }); window.LCNDA_EXT.openDiagramEditor(null, {spec: x, name: 'Essai'}); }, s); await p.waitForSelector(D + '[data-dg-preview] svg'); };
    const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png')}); } };
    try {
        for (const [w, dark] of [[1440, false], [390, true]]) await t(`navigateur ${w} px${dark ? ', sombre' : ''} : choisir une entrée la joue ; « Devient… » dit ce qui voyage ; rien ne déborde`, async () => {
            const p = await (await browser.newContext({viewport: {width: w, height: 900}, colorScheme: dark ? 'dark' : 'light'})).newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
            await p.goto(base2, {waitUntil: 'domcontentloaded', timeout: 120000}); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramAnime && window.LCNDA_EXT?.animExport, null, {timeout: 60000});
            if (dark) await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await open(p, tab('columns')); const svg = () => p.$eval(D + '[data-dg-preview] svg', s => s.outerHTML), rest = await svg(); assert.equal(await p.$(D + '[data-dgp-play]'), null);
            await p.$eval(D + '[data-dg-tab="perso"]', x => x.click()); await p.waitForSelector(D + '[data-dgp-xsec="entree"]', {state: 'attached'}); await p.$eval(D + '[data-dgp-xsec="entree"]', d => { d.open = true; });
            await p.$eval(D + '[data-dgt-how][value="grow"]', x => x.click()); await p.waitForSelector(D + '[data-dgp-play] [data-dgp-p]'); await p.waitForTimeout(700); const a = await svg(); await p.waitForTimeout(500); assert.ok(a !== rest && a !== await svg(), 'l’entrée ne se joue pas'); await p.waitForTimeout(4200);
            await p.selectOption(D + '[data-dgt-add]', 'pie'); await p.waitForFunction(d => /5 sur 5/.test(document.querySelector(d + '[data-dgt-say="0"]')?.textContent || ''), D, {timeout: 8000});
            await p.waitForTimeout(400); await p.$eval(D + '[data-dgp-play] input[type=range]', r => { r.value = String(Number(r.max) - 1.2); r.dispatchEvent(new Event('input', {bubbles: true})); });
            await p.$eval(D + '[data-dgp-xsec="entree"]', d => { d.querySelector('.dgt-more').open = true; d.scrollIntoView(); }); await p.waitForTimeout(200); await shot(p, `section-${w}`);
            const over = await p.evaluate(() => { const s = document.querySelector('[data-dgp-xsec="entree"]'), r = document.querySelector('.h-dgp-play'); return [document.documentElement.scrollWidth - innerWidth, s.scrollWidth - s.clientWidth, r.getBoundingClientRect().right - innerWidth]; }); assert.ok(over.every(x => x <= 1), 'déborde : ' + over.join());
            await p.$eval(D + '[data-dgt-del="0"]', x => x.click()); await p.waitForFunction(d => !document.querySelector(d + '[data-dgt-say]'), D); await p.close();
        });
        await t('navigateur : posé, l’entrée se joue une fois puis laisse le dessin d’origine ; rien si « Réduire les animations »', async () => {
            for (const calm of [false, true]) { const p = await (await browser.newContext({viewport: {width: 1200, height: 900}, reducedMotion: calm ? 'reduce' : 'no-preference'})).newPage(); p.on('pageerror', e => errors.push(e.message));
                await p.goto(base2, {waitUntil: 'domcontentloaded', timeout: 120000}); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramAnime, null, {timeout: 60000});
                const r = await p.evaluate(async s => { const E = window.LCNDA_EXT, b = document.createElement('div'); b.className = 'h-dg-svg'; b.style.width = '600px'; document.body.prepend(b); b.innerHTML = E.diagramRender.svg(s); const svg = b.firstElementChild; E.diagramPerso.mount(b, s); let seen = 0; for (let i = 0; i < 40; i++) { await new Promise(q => setTimeout(q, 60)); if (b.querySelector('.dgt-lay')) seen++; } return {seen, same: b.firstElementChild === svg, left: b.querySelectorAll('.dgt-lay').length, cls: b.classList.contains('dgt-plays')}; }, tab('columns', {entree: {how: 'grow', dur: 1}}));
                assert.ok(calm ? r.seen === 0 : r.seen > 3, JSON.stringify(r)); assert.deepEqual([r.same, r.left, r.cls], [true, 0, false]); await p.close(); }
        });
        await t('navigateur : une vraie vidéo sort (WebM), et la fenêtre « Exporter » la propose une seule fois', async () => {
            const p = await (await browser.newContext({viewport: {width: 1200, height: 900}})).newPage(); p.on('pageerror', e => errors.push(e.message)); await p.goto(base2, {waitUntil: 'domcontentloaded', timeout: 120000}); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramAnime && window.LCNDA_EXT?.animExport, null, {timeout: 60000});
            const r = await p.evaluate(async s => { const E = window.LCNDA_EXT, A = E.diagramAnime, x = E.diagramExportExtra({name: 'x', getSpec: () => s, fileName: 'x'}).formats.map(f => f.id).filter(i => /^dga/.test(i)), o = await A.makeFilm(await A.shared(s), {kind: 'webm'}); return {x, ext: o.ext, size: o.blob.size}; }, tab('columns', {entree: {how: 'grow', dur: .6}, devient: {list: [{kind: 'pie'}], dur: .6, hold: .2}}));
            assert.deepEqual(r.x, ['dga-mp4', 'dga-webm', 'dga-gif']); assert.ok(r.size > 5000, JSON.stringify(r)); await p.close(); return `${r.ext}, ${r.size} octets`;
        });
        await t('navigateur : aucune erreur', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};
(async () => { if (!process.env.ONLY_BROWSER) await nodePart(); if (!process.env.NO_BROWSER) await browserPart(); console.log(failed ? `\n✗ ${failed} échec(s), ${n} réussi(s)` : `\n✓ ${n} essais réussis`); process.exit(failed ? 1 : 0); })();
