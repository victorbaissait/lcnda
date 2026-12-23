'use strict';
/**
 * ⚙️ Personnaliser +++ (heritage-diagram-perso-plus3.js) — vingt réglages de plus pour les diagrammes.
 *     node tests/test-diagram-perso-plus3.js            (DGP3_SHOTS=dossier : captures)
 * Bac à sable (les fichiers de diagrammes, dans l'ordre d'index.php) :
 *   0. chargé une fois, après Personnaliser ++ ; sans o.p3 rien ne change ; p3 dans les styles enregistrés (l'allure seulement) ;
 *   1. portrait au bout de la barre (décédé : la photo dans le dessin ; vivant : les initiales) ;  2. drapeaux et blasons ;
 *   3. catégories rangées ;  4. renommées ;  5. cachées (aussi une série) ;  6. fond perdu et traits de coupe ;
 *   7. daltonisme (filtres, aperçu seulement) ;  8. pour projeter ;  9. barres qui poussent (jamais dans le fichier) ;
 *  10. diagrammes liés (filtre passager) ;  11. calendrier républicain ;  12. bandes des crises ;  13. repère national sourcé ;
 *  14. formes des points ;  15. titre écrit tout seul ;  16. clic droit (menus) ;  17. fond dégradé ou image ;  18. frontières lissées ;
 *  19. livres, sous, deniers et mesures anciennes sur l'axe ;  20. avant / après ;  + textes traduits.
 * Navigateur (PHP + Playwright, sinon sauté) : l'éditeur, les sections, renommer d'un clic sur l'aperçu, cacher d'un clic dans la
 * légende (↶ Annuler), le clic droit, l'aperçu daltonien, avant / après (Revenir), deux diagrammes liés sur une page
 * (✕ Retirer le filtre), l'export avec fond perdu, 390 px en sombre sans débordement, aucune erreur JS.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');

const idx = src('index.php');
const files = ['app-i18n.js', 'app-autrefois-engine.js', 'heritage-calendar-more.js', ...[...idx.matchAll(/assets\/js\/((?:heritage-diagram|app-diagram)[^"?]*\.js)/g)].map(m => m[1]).filter(f => f !== 'app-diagrammes-onglet.js')];
files.push(...require('./lib/diagrammes-tard').tardFiles(path.resolve(__dirname, '..'))); // les dessins chargés à la demande : là tout de suite, pour être vérifiés eux aussi
const STORE = new Map();
const el = () => ({style: {}, classList: {add() {}, remove() {}, contains() { return false; }, toggle() {}}, setAttribute() {}, removeAttribute() {}, getAttribute() { return null; }, hasAttribute() { return false; }, appendChild() {}, append() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, dataset: {}});
const sb = {window: {}, console: {log() {}, warn() {}, error() {}, info() {}}, setTimeout, clearTimeout, performance, Intl, Math, JSON, TextDecoder, MutationObserver: class { observe() {} }, CSS: {escape: s => s},
    fetch: () => new Promise(() => {}),
    localStorage: {getItem: k => (STORE.has(k) ? STORE.get(k) : null), setItem: (k, v) => STORE.set(k, String(v)), removeItem: k => STORE.delete(k)},
    document: {documentElement: el(), body: el(), head: el(), querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: el, getElementById: () => null}};
sb.window.LCNDA_APP = {state: {bootstrap: {startPersonId: 1}}, api: () => new Promise(() => {})};
sb.window.document = sb.document; sb.window.localStorage = sb.localStorage; sb.window.addEventListener = () => {};
sb.window.LCNDA_FONTS = {stack: k => ({georgia: '"Georgia",serif'}[k] || '')};
vm.createContext(sb);
const loadErr = [];
for (const f of files) { try { vm.runInContext(src('assets/js/' + f), sb, {filename: f}); } catch (e) { if (!/autrefois|calendar-more/.test(f)) loadErr.push(f + ' : ' + e.message); } }
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, P3 = ext.diagramPerso3, PS = ext.diagramPerso;
ext.diagramAppOpts?.wireMaps?.(); ext.diagramPerso?.hook?.(); ext.diagramPersoPlus?.install?.(); ext.diagramPerso2?.install?.(); P3?.install?.();
const J = v => JSON.parse(JSON.stringify(v));
const norm = svg => { let out = String(svg).replace(/dgs\d+/g, '').replace(/data-(geo|lay|fb)-wait="[a-z]+\d+"/g, ''); const ids = [...new Set([...out.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]))]; ids.forEach((id, n) => { out = out.split(`"${id}"`).join(`"#${n}"`).split(`#${id})`).join(`#${n})`).split(`"#${id}"`).join(`"##${n}"`); }); return out; }; // aussi href="#id" (un texte le long d'un tracé)
const sample = k => ({kind: k, o: {}, ...J(R.KINDS[k].sample ? R.KINDS[k].sample() : {})});
const YR = [['1790', 12], ['1794', 28], ['1798', 35], ['1802', 18], ['1806', 30], ['1810', 41]];
const cols = (p3, o = {}, rows = YR) => ({kind: 'columns', series: [{name: 'Baptêmes'}], rows: rows.map(([label, s0]) => ({label, s0})), o: {title: 'Baptêmes', ...o, ...(p3 ? {p3} : {})}});
const pie = p3 => ({kind: 'pie', series: [{name: 'Personnes'}], rows: [{label: 'Femmes', s0: 512}, {label: 'Hommes', s0: 498}, {label: 'Inconnu', s0: 23}], o: {title: 'Femmes et hommes', ...(p3 ? {p3} : {})}});
const two = p3 => ({kind: 'columns', series: [{name: 'Baptêmes'}, {name: 'Sépultures'}], rows: [{label: 'A', s0: 3, s1: 4, ids1: '7,8'}, {label: 'B', s0: 5, s1: 6}], o: {...(p3 ? {p3} : {})}});
const sec = id => (ext.diagramPersoExtra || []).find(x => x.id === id);
const secHtml = (id, s) => { const x = sec(id); return x && (!x.when || x.when(s)) ? x.html(s) : ''; };
const barsOf = svg => [...svg.matchAll(/<rect x="([\d.-]+)" y="([\d.-]+)" width="([\d.]+)" height="([\d.]+)" fill="([^"]+)"><title>([^<]*)<\/title><\/rect>/g)].map(m => ({x: +m[1], y: +m[2], w: +m[3], h: +m[4], fill: m[5], t: m[6]}));
const texts = svg => [...svg.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g)].map(m => m[1]);

/* ── le vrai éditeur, dans un navigateur (sauté sans PHP ou sans Playwright) ── */
const {spawn, spawnSync} = require('node:child_process');
const os = require('node:os');
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const SHOTS = process.env.DGP3_SHOTS || '';
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1'});
const freePort = () => new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
async function browserPart() {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({chromium} = require('playwright')); } catch (__) { console.log('… pas de Playwright : partie navigateur sautée'); return; } }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-dgp3-')); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r0 = spawnSync(php, ['-r', 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; db();'], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)}); if (r0.status !== 0) throw new Error(r0.stderr || r0.stdout);
    const seed = spawnSync(php, [path.join(appRoot, 'tests/fixtures/diagram-famille-seed.php')], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)}); if (seed.status !== 0 || !/^ok famille/m.test(seed.stdout)) throw new Error(seed.stderr || seed.stdout);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    let browser;
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        browser = await chromium.launch({});
        for (const [label, vp, scheme] of [['1360 px', {width: 1360, height: 900}, 'light'], ['sombre, 390 px', {width: 390, height: 844}, 'dark']]) {
            const ctx = await browser.newContext({viewport: vp, colorScheme: scheme}), p = await ctx.newPage(), errors = [];
            p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
            await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramPerso3, null, {timeout: 30000}); await p.waitForTimeout(400);
            if (scheme === 'dark') await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            const shot = async name => { if (!SHOTS) return; fs.mkdirSync(SHOTS, {recursive: true}); const e = await p.$('.h-dg-dlg'); await (e || p).screenshot({path: path.join(SHOTS, `${name}-${vp.width}.png`)}); };
            const specNow = () => p.evaluate(() => document.querySelector('.h-dg-dlg')._spec());
            const waitPrev = (re, ms = 8000) => p.waitForFunction(r => new RegExp(r).test(document.querySelector('.h-dg-dlg [data-dg-preview] svg')?.outerHTML || ''), re.source, {timeout: ms});
            const openSecs = () => p.evaluate(() => document.querySelectorAll('.h-dg-dlg [data-dgp-xsec^="p3-"]').forEach(d => { d.open = true; }));
            const undo = async () => { await p.locator('.toast-region button:has-text("Annuler")').last().click(); };
            await t(`navigateur (${label}) : ⚙️ Personnaliser a les sections +++ ; renommer d’un clic, cacher dans la légende, ↶ Annuler`, async () => {
                await p.evaluate(s => window.LCNDA_EXT.openDiagramEditor(null, {spec: s, name: 'Essai +++'}), two(null)); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg');
                await p.click('.h-dg-dlg [data-dg-tab="perso"]'); await p.waitForSelector('.h-dg-dlg [data-dgp]');
                for (const id of ['p3-people', 'p3-cats', 'p3-print', 'p3-link', 'p3-time', 'p3-title', 'p3-bg', 'p3-unit', 'p3-cmp']) assert.ok(await p.$(`.h-dg-dlg [data-dgp-xsec="${id}"]`), id);
                assert.equal(await p.$('.h-dg-dlg [data-dgp-xsec="p3-shapes"]'), null, 'pas de formes de points pour des colonnes');
                await openSecs();
                // ✎ renommer : clic sur « A » dans l'aperçu
                await p.evaluate(() => { window.LCNDA_APP.askText = async () => 'Anjou'; });
                await p.locator('.h-dg-dlg [data-dg-preview] svg text.dgp3-renamable', {hasText: /^A/}).first().click();
                await waitPrev(/>Anjou</); assert.equal((await specNow()).o.p3.ren.A, 'Anjou');
                // 🙈 cacher : clic sur « Sépultures » dans la légende ; la barre sous l'aperçu les remet
                await p.locator('.h-dg-dlg [data-dg-preview] svg text.dgp3-hidable', {hasText: 'Sépultures'}).click();
                await p.waitForFunction(() => !/Sépultures/.test(document.querySelector('.h-dg-dlg [data-dg-preview] svg')?.outerHTML || ''));
                assert.deepEqual((await specNow()).o.p3.hide, ['Sépultures']);
                assert.ok(await p.$('.h-dg-dlg [data-dgp3-unhide="Sépultures"]'), 'la liste des cachées');
                await undo(); await waitPrev(/Sépultures/);
                await shot('perso-plus3');
            });
            await t(`navigateur (${label}) : ranger (glisser), clic droit sur une barre, aperçu daltonien, avant / après`, async () => {
                await openSecs(); // glisser « A » sur « B » (souris fine : les flèches ↑ ↓ communes sont cachées, la poignée ⠿ reste)
                const down = p.locator('.h-dg-dlg [data-dgp3-cat="A"] [data-dgp3-down]');
                // heritage-dnd.js range la ligne un peu après (≤ 600 ms) et cache alors ↑ ↓ : regarder les flèches seulement une fois la ligne rangée
                await p.waitForFunction(() => !!document.querySelector('.h-dg-dlg [data-dgp3-cat="A"] [data-dgp3-down]')?.closest('[data-ord-row]'), null, {timeout: 5000});
                if (await down.isVisible()) await down.click(); else await p.locator('.h-dg-dlg [data-dgp3-cat="A"]').dragTo(p.locator('.h-dg-dlg [data-dgp3-cat="B"]'));
                await p.waitForFunction(() => JSON.stringify(document.querySelector('.h-dg-dlg')._spec().o.p3?.order) === '["B","A"]');
                // clic droit sur une barre : Couleur, Étiquette, Cacher
                const bar = p.locator('.h-dg-dlg [data-dg-preview] svg rect:has(title)').first();
                await bar.click({button: 'right'}); await p.waitForSelector('.ui-actmenu', {timeout: 5000});
                const menu = await p.evaluate(() => [...document.querySelectorAll('.ui-actmenu')].pop()?.textContent || '');
                for (const w of ['Couleur', 'Étiquette', 'Cacher']) assert.match(menu, new RegExp(w));
                await p.keyboard.press('Escape');
                // 👁 aperçu daltonien : un filtre sur l'aperçu seulement
                await p.selectOption('.h-dg-dlg [data-dgp3-cvd]', 'deutan');
                assert.match(await p.evaluate(() => document.querySelector('.h-dg-dlg [data-dg-preview] svg').style.filter), /dgp3-cvd-deutan/);
                assert.ok(await p.$('#dgp3-cvd-defs filter#dgp3-cvd-deutan feColorMatrix'));
                assert.doesNotMatch(JSON.stringify(await specNow()), /deutan/, 'pas enregistré');
                await p.selectOption('.h-dg-dlg [data-dgp3-cvd]', '');
                // 🔍 avant / après
                await openSecs(); await p.check('.h-dg-dlg [data-dgp3-cmpon]'); await openSecs();
                await p.check('.h-dg-dlg [data-dgp3="proj"]');
                await p.waitForSelector('.h-dg-dlg [data-dgp3-cmp] [data-dgp3-back]', {timeout: 8000});
                assert.ok(await p.$('.h-dg-dlg [data-dgp3-cmp] svg'), 'le dessin d’avant');
                await p.click('.h-dg-dlg [data-dgp3-back]');
                await p.waitForFunction(() => !document.querySelector('.h-dg-dlg')._spec().o.p3?.proj, null, {timeout: 5000});
                assert.equal(await p.$('.h-dg-dlg [data-dgp3-cmp]'), null);
                await shot('perso-plus3-cmp');
                const over = await p.evaluate(() => { const d = document.querySelector('.h-dg-dlg'); return [...d.querySelectorAll('[data-dgp3-pane] *, .dgp3-bar *')].filter(e => e.getBoundingClientRect().right > d.getBoundingClientRect().right + 1 && e.offsetParent).map(e => e.tagName + '.' + e.className).slice(0, 5); });
                assert.deepEqual(over, [], 'rien ne dépasse');
                await p.keyboard.press('Escape');
            });
            await t(`navigateur (${label}) : deux diagrammes liés sur une page ; un clic filtre l’autre, « ✕ Retirer le filtre »`, async () => {
                await p.evaluate(([a, b]) => { document.querySelectorAll('dialog[open]').forEach(d => d.close?.()); const pg = document.createElement('section'); pg.className = 'page'; pg.id = 'dgp3-test';
                    pg.innerHTML = '<div class="h-dg-svg" id="ga"></div><div class="h-dg-svg" id="gb"></div>'; document.body.appendChild(pg);
                    const R = window.LCNDA_EXT.diagramRender; [['ga', a], ['gb', b]].forEach(([id, s]) => { const box = document.getElementById(id); box.innerHTML = R.svg(s); window.LCNDA_EXT.diagramPerso.mount(box, s); }); },
                [pie({link: true}), {kind: 'bars', series: [{name: 'Âge moyen'}], rows: [{label: 'Femmes', s0: 61}, {label: 'Hommes', s0: 58}, {label: 'Inconnu', s0: 40}], o: {p3: {link: true}}}]);
                await p.locator('#ga svg path:has(title)').first().click();
                await p.waitForSelector('#dgp3-test [data-dgp3-unfilt]');
                assert.equal(await p.evaluate(() => (document.querySelector('#gb svg').outerHTML.match(/<rect [^>]*><title>/g) || []).length), 1, 'l’autre ne garde que Femmes');
                await p.locator('#gb + [data-dgp3-filt] [data-dgp3-unfilt]').click();
                await p.waitForFunction(() => (document.querySelector('#gb svg').outerHTML.match(/<rect [^>]*><title>/g) || []).length === 3);
                await p.evaluate(() => document.getElementById('dgp3-test').remove());
            });
            await t(`navigateur (${label}) : aucune erreur JavaScript`, () => { assert.deepEqual(errors, []); });
            await ctx.close();
        }
    } finally { if (browser) await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
}

(async () => {
    await t('0. chargé une fois, après Personnaliser ++ ; sans o.p3 rien ne change ; p3 dans les styles enregistrés', () => {
        assert.deepEqual(loadErr, []);
        assert.ok(files.indexOf('heritage-diagram-perso-plus3.js') > files.indexOf('heritage-diagram-perso-plus2.js'));
        assert.ok(R.p3 && R.__p3 && R.prepare.__p3 && R.overlay.__p3);
        P3.install(); const once = R.svg(cols({trim: true}), 600); assert.equal((once.match(/dgp3-marks/g) || []).length, 1, 'branché une seule fois');
        const bad = [];
        for (const k of Object.keys(R.KINDS)) { const s = sample(k), a = norm(R.svg(J(s), 900)), b = norm(R.svg({...J(s), o: {...J(s).o, p3: {}}}, 900));
            if (a !== b || /dgp3/.test(a)) bad.push(k); }
        assert.deepEqual(bad, []);
        assert.ok(PS.STYLE_KEYS.includes('p3'));
        const s = cols({proj: true, trim: true, order: ['1810'], ren: {1790: 'x'}, bg: {t: 'grad', c1: '#ff0000'}, evil: '"><script>'});
        const st = PS.currentStyle(s); assert.deepEqual(J(st.v.p3), {trim: true, proj: true, bg: {t: 'grad', dir: 'v', c1: '#ff0000'}}, 'l’allure seulement');
        const other = cols({order: ['1802'], hide: ['1790']}); PS.applyStyle(other, st);
        assert.deepEqual(J(other.o.p3), {order: ['1802'], hide: ['1790'], trim: true, proj: true, bg: {t: 'grad', dir: 'v', c1: '#ff0000'}}, 'appliqué avec le style, l’ordre et les cachées restent');
        assert.deepEqual(J(P3.clean({bg: {t: 'img', data: 'javascript:alert(1)'}, unit: {k: 'x'}, smooth: 9, crises: 'tout'})), {bg: {t: 'img', op: 35}});
    });

    await t('1. portrait de l’ancêtre au bout de sa barre : la photo pour un décédé, les initiales pour un vivant (jamais sa photo dans le dessin)', () => {
        P3.PEOPLE.set(41, {name: 'Jean MAZAUD', living: 'deceased', private: false, portrait: 'p/jean.jpg', data: 'data:image/jpeg;base64,QUJD'});
        P3.PEOPLE.set(42, {name: 'Marie LACOMBE', living: 'living', private: false, portrait: 'p/marie.jpg'});
        P3.PEOPLE.set(43, {name: 'Paul DURAND', living: 'deceased', private: true, portrait: 'p/paul.jpg', data: 'data:image/jpeg;base64,WFla'});
        const s = {kind: 'bars', series: [{name: 'Enfants'}], rows: [{label: 'Jean MAZAUD', s0: 9, pid: 41}, {label: 'Marie LACOMBE', s0: 3, ids0: '42'}, {label: 'Paul DURAND', s0: 5, pid: 43}, {label: 'Famille', s0: 4, ids0: '1,2'}], o: {p3: {portrait: true}}};
        const out = R.svg(s, 700);
        assert.equal((out.match(/<g class="dgp3-por">/g) || []).length, 1, 'une seule photo : le décédé');
        assert.match(out, /<image href="data:image\/jpeg;base64,QUJD"/);
        assert.match(out, /class="dgp3-ini" data-dgp3-pid="42"><title>Marie LACOMBE<\/title>[\s\S]*?>ML<\/text>/, 'le vivant : ses initiales');
        assert.doesNotMatch(out, /marie\.jpg|paul\.jpg|WFla/, 'ni la photo du vivant, ni celle d’une fiche confidentielle');
        assert.equal(P3.pidOf({ids0: '1,2'}), 0, 'plusieurs personnes : pas un portrait');
        assert.doesNotMatch(R.svg({...s, o: {}}, 700), /dgp3/);
        assert.match(secHtml('p3-people', s), /data-dgp3="portrait"/); assert.doesNotMatch(secHtml('p3-people', {kind: 'line', o: {}}), /portrait/);
    });

    await t('2. petits drapeaux et blasons à côté des noms de lieux (données de l’app seulement)', () => {
        P3.ARMS.set('tulle', {tint: P3.tintOf('D’azur au lion d’or'), blazon: 'D’azur au lion d’or', commune: 'Tulle', url: ''});
        const s = {kind: 'bars', series: [{name: 'Naissances'}], rows: [{label: 'France', s0: 9}, {label: 'Italie', s0: 3}, {label: 'Tulle', s0: 2}, {label: 'Ailleurs', s0: 1}], o: {p3: {placeIc: true}}};
        const out = R.svg(s, 700);
        assert.equal((out.match(/<g class="dgp3-flag">/g) || []).length, 2, 'France et Italie');
        assert.match(out, /fill="#002395"/); assert.match(out, /fill="#009246"/);
        assert.match(out, /class="dgp3-arms"[^>]*fill="#2a5caa"[^>]*><title>Armoiries de Tulle : D’azur au lion d’or — blasonnement : Wikipédia, CC BY-SA 4.0<\/title>/, 'le champ d’azur, le blasonnement crédité');
        assert.equal(P3.tintOf('De gueules à la croix d’argent'), '#c8102e');
        assert.ok(R.svg({...s, kind: 'columns'}, 700).includes('dgp3-flag'), 'aussi sous les colonnes');
    });

    await t('3. catégories rangées à la main (par leur nom d’origine, gardé quand les chiffres sont relus)', () => {
        const out = R.svg(pie({order: ['Inconnu', 'Femmes']}), 500), legend = texts(out).filter(x => ['Femmes', 'Hommes', 'Inconnu'].includes(x));
        assert.deepEqual(legend, ['Inconnu', 'Femmes', 'Hommes']);
        const s = cols(null); P3.setPath(s, 'order', ['1810', '1790']); assert.deepEqual(J(s.o.p3.order), ['1810', '1790']);
        assert.deepEqual(barsOf(R.svg(s, 600)).map(b => b.t.split(' ')[0]), ['1810', '1790', '1794', '1798', '1802', '1806']);
        assert.match(secHtml('p3-cats', s), /data-dgp3-cat="1810"[^>]*draggable="true"[\s\S]*data-dgp3-cat="1790"/, 'la liste dans l’ordre choisi');
        assert.match(secHtml('p3-cats', s), /data-dgp3-up[\s\S]*data-dgp3-down/, '↑ ↓ au clavier');
    });

    await t('4. renommer une catégorie (et une série)', () => {
        const out = R.svg(two({ren: {A: 'Anjou', Sépultures: 'Décès'}}), 600);
        assert.ok(texts(out).includes('Anjou') && !texts(out).includes('A')); assert.ok(texts(out).includes('Décès'));
        const s = two({ren: {A: 'Anjou'}}), m = P3.catOfEl({querySelector: () => ({textContent: 'Anjou — Sépultures : 4'})}, s);
        assert.deepEqual(J(m), {k: 'row', l: 'A', ser: 'Sépultures'}, 'un élément du dessin → son nom d’origine');
        assert.match(secHtml('p3-cats', s), /Anjou <small>\(A\)<\/small>/);
    });

    await t('5. cacher une valeur (une part, une série) : gardé dans le diagramme', () => {
        const out = R.svg(pie({hide: ['Inconnu']}), 500); assert.ok(!texts(out).includes('Inconnu') && texts(out).includes('Femmes'));
        const tw = R.svg(two({hide: ['Baptêmes']}), 600), b = [...tw.matchAll(/<rect [^>]*><title>([^<]*)<\/title>/g)].map(m => m[1]);
        assert.equal(b.length, 2); assert.ok(b.every(x => !/Baptêmes/.test(x)), 'la série cachée'); assert.match(b[0], /: 4$/, 'les chiffres de la série restante');
        assert.match(tw, /data-dfa-pids="7,8"/, 'les personnes derrière une barre suivent leur série');
        assert.equal(barsOf(R.svg(pie({hide: ['Femmes', 'Hommes', 'Inconnu']}), 500)).length, 0); assert.match(R.svg(pie({hide: ['Femmes', 'Hommes', 'Inconnu']}), 500), /Femmes/, 'tout caché : rien n’est caché');
    });

    await t('6. prêt pour l’imprimeur : fond perdu de 3 mm et traits de coupe (export)', () => {
        const a = R.svg(cols(null), 600), b = R.svg(cols({trim: true}), 600);
        const W = +a.match(/viewBox="0 0 ([\d.]+) /)[1], vb = b.match(/viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/), o = (3 + 1 + 5) * 96 / 25.4;
        assert.ok(Math.abs(+vb[1] + o) < .05 && Math.abs(+vb[3] - (W + 2 * o)) < .05, vb[0]);
        assert.equal((b.match(/<g class="dgp3-marks">([\s\S]*?)<\/g>/)[1].match(/<line /g) || []).length, 8, 'deux traits par coin');
        assert.match(b, /<rect class="dg-bg" x="-11.34" y="-11.34" width="[\d.]+" height="[\d.]+" fill="#ffffff"/, 'le fond va 3 mm plus loin');
        assert.match(R.svg(cols({trim: true, bg: {t: 'grad'}}), 600), /class="dg-bg" x="-11.34"[^>]*fill="url\(#dgp3bg/, 'avec un fond en dégradé');
    });

    await t('7. aperçu « comme le voit un daltonien » : trois filtres, rien dans le diagramme', () => {
        assert.deepEqual(Object.keys(P3.CVD), ['protan', 'deutan', 'tritan']);
        Object.values(P3.CVD).forEach(m => assert.equal(m.split(' ').length, 20));
        assert.doesNotMatch(P3.SECTIONS.map(s => s.id).join(), /cvd/, 'pas un réglage enregistré : sous l’aperçu');
        assert.ok(!('cvd' in P3.clean({cvd: 'protan'})));
    });

    await t('8. pour projeter : gros textes, noir sur blanc, traits épais', () => {
        const a = R.svg(cols(null), 600), b = R.svg(cols({proj: true}, {fg: '#777777', bg: 'custom', bgColor: '#333333'}), 600);
        const fs = s => +s.match(/<text x="[\d.]+" y="[\d.]+" font-size="([\d.]+)"/)[1];
        assert.ok(fs(b) >= fs(a) * 1.45, `${fs(b)} ≥ 1,5 × ${fs(a)}`);
        assert.match(b, /color="#000000"/); assert.match(b, /class="dg-bg"[^>]*fill="#ffffff"/);
        assert.match(R.svg({...sample('line'), o: {p3: {proj: true}}}, 600), /stroke-width="4.5"/);
    });

    await t('9. barres qui poussent : sur la page seulement, jamais dans le fichier ; désactivable', () => {
        assert.doesNotMatch(R.svg(cols({grow: true}), 600), /animation|dgp3-grow/);
        const css = src('assets/css/heritage-diagram-options.css');
        assert.match(css, /@keyframes dgp3gv/); assert.match(css, /prefers-reduced-motion:reduce\)\{\.dgp3-grow \*\{animation:none/); assert.match(css, /a11y-reduce-motion \.dgp3-grow/);
        assert.match(secHtml('p3-print', cols(null)), /data-dgp3="grow"/);
    });

    await t('10. diagrammes liés : un filtre passager (__p3f), jamais enregistré', () => {
        const f = R.svg({...pie({link: true}), o: {...pie({link: true}).o, __p3f: 'Hommes'}}, 500);
        assert.ok(texts(f).includes('Hommes') && !texts(f).includes('Femmes'));
        const none = R.svg({...pie(null), o: {__p3f: 'Personne'}}, 500); assert.ok(texts(none).includes('Femmes'), 'valeur absente : rien ne change');
        assert.ok(!('__p3f' in P3.clean({__p3f: 'x'}))); assert.match(secHtml('p3-link', pie(null)), /data-dgp3="link"/);
        assert.equal(typeof P3.filterOthers, 'function');
    });

    await t('11. années en calendrier républicain (seulement quand la période s’y prête)', () => {
        const out = R.svg(cols({rep: true}), 600);
        for (const w of ['1794 · an II', '1798 · an VI', '1802 · an X']) assert.ok(texts(out).includes(w), w);
        assert.ok(texts(out).includes('1790') && texts(out).includes('1806'), 'hors du calendrier : comme avant');
        assert.equal(P3.repLabel(1792), '1792 · an I'); assert.equal(P3.repLabel(1805), '1805 · an XIII'); assert.equal(P3.repLabel(1806), null);
        const late = cols({rep: true}, {}, [['1850', 3], ['1860', 4]]); assert.equal(norm(R.svg(late, 600)), norm(R.svg({...late, o: {title: 'Baptêmes'}}, 600)), 'période sans rapport : rien ne change');
    });

    await t('12. bandes des guerres et crises (Le monde autour) derrière l’axe de temps, sourcées ↗', () => {
        const doc = JSON.parse(src('assets/data/monde-autour.json')); P3._data.crises.set(doc);
        const out = R.svg(cols({crises: 'france'}, {}, [['1860', 3], ['1880', 5], ['1900', 4], ['1920', 6]]), 700);
        assert.match(out, /<rect class="dgp3-crisis"[^>]*mix-blend-mode:multiply/);
        const titles = [...out.matchAll(/<a href="(https:[^"]+)"[^>]*><title>↗ [^<]*<\/title><text[^>]*>([^<]*↗)<\/text><\/a>/g)]; // (le lien porte son infobulle « ↗ adresse » depuis 0696f5c8)
        assert.ok(titles.length >= 1, 'au moins une crise, avec son lien'); titles.forEach(m => assert.ok(doc.events.some(e => e.crisis && e.url && m[1] === e.url.replace(/&/g, '&amp;'))));
        assert.match(out, /CC BY-SA 4.0/);
        assert.doesNotMatch(R.svg(cols({crises: 'france'}), 700), /Vendée/, 'la France seulement'); assert.match(R.svg(cols({crises: 'all'}), 700), /Guerres de Vendée ↗/, 'aussi les crises locales');
        assert.doesNotMatch(R.svg(pie({crises: 'all'}), 500), /dgp3-crisis/, 'sans axe de temps : rien');
    });

    await t('13. repère national (moyennes françaises livrées), sourcé ↗', () => {
        const doc = JSON.parse(src('assets/data/moyennes-france.json')); P3._data.ref.set(doc);
        const s = {kind: 'line', series: [{name: 'Âge au mariage'}], rows: [['1740', 26], ['1760', 27], ['1780', 28], ['1800', 27]].map(([label, s0]) => ({label, s0})), o: {p3: {ref: {ind: 'age_marriage', sex: 'h'}}}};
        const out = R.svg(s, 700);
        assert.match(out, /<g class="dgp3-ref">/); assert.match(out, /stroke-dasharray="6 3"><title>France \(1740-1789\) : 27–28,5/);
        const a = out.match(/<a href="(https:[^"]+)"[^>]*><title>↗ [^<]*<\/title><text[^>]*>(Repère France[^<]*↗)<\/text><\/a>/); assert.ok(a, 'la source, avec ↗'); assert.equal(a[1], doc.sources.henry_houdaille_1979.url);
        assert.doesNotMatch(R.svg({...s, o: {p3: {ref: {ind: 'nope'}}}}, 700), /dgp3-ref/);
    });

    await t('14. forme des points selon le groupe (nuage de points)', () => {
        const s = {kind: 'scatter', rows: [{label: 'Jean', x: 1, y: 2, group: 'Paysans'}, {label: 'Marie', x: 2, y: 3, group: 'Artisans'}, {label: 'Paul', x: 3, y: 1, group: 'Paysans'}], o: {p3: {shapes: true, shapeOf: {Artisans: 'star'}}}};
        const out = R.svg(s, 600);
        assert.equal((out.match(/<circle [^>]*class="dgp3-pt"|<circle cx="[^"]*" cy="[^"]*" r="[^"]*" class="dgp3-pt"/g) || []).length, 2, 'Paysans : ronds');
        assert.equal((out.match(/<polygon [^>]*class="dgp3-pt"/g) || []).length, 1, 'Artisans : étoile');
        assert.match(out, /<g class="dgp3-shapekey">[\s\S]*Paysans[\s\S]*Artisans/);
        assert.ok(R.KINDS.scatter.grids[0].cols.some(c => c.k === 'group'), 'la colonne « Groupe »');
        assert.match(secHtml('p3-shapes', s), /data-dgp3="shapeOf.Artisans"/);
        assert.doesNotMatch(R.svg({...s, o: {}}, 600), /dgp3/);
    });

    await t('15. titre écrit tout seul d’après la source et les années, modifiable', () => {
        sb.window.LCNDA_EXT.diagramSource = {...ext.diagramSource, summary: () => ({who: 'en Corrèze', years: '1800–1900', what: 'Naissances'})};
        const s = cols(null); assert.equal(P3.autoTitle(s), 'Naissances en Corrèze, 1800-1900');
        assert.match(R.svg({...s, o: {title: 'Vieux', p3: {autoT: true}}}, 600), />Naissances en Corrèze, 1800-1900</);
        assert.match(secHtml('p3-title', s), /« Naissances en Corrèze, 1800-1900 »[\s\S]*data-dgp3-title/);
        sb.window.LCNDA_EXT.diagramSource = {...ext.diagramSource, summary: () => ({})};
        assert.equal(P3.autoTitle(cols(null)), 'Baptêmes, 1790-1810', 'sans source : la série et les années des lignes');
    });

    await t('16. réglages rapides au clic droit (barre : couleur, étiquette, cacher ; légende : place ; titre : taille)', () => {
        let got = null; sb.window.LCNDA_UI = {contextMenu: (e, items, o) => { got = {items, o}; }};
        const api = {spec: () => specK, changed() {}, repaintPerso() {}}, specK = pie(null), shown = J(specK);
        const mk = (tag, attrs = {}, kids = {}) => ({tagName: tag, getAttribute: k => attrs[k] ?? null, closest: sel => (sel.includes(tag) && !/dg-note|dg-legend/.test(sel) ? mk.self : null), querySelector: () => kids.title || null, ...kids});
        const bar = {tagName: 'path', getAttribute: () => '#4e79a7', closest(sel) { return /dg-note|dg-legend|^text$/.test(sel) ? null : this; }, querySelector: () => ({textContent: 'Hommes : 498 (48,2 %)'})};
        assert.ok(P3.quickMenu({target: bar, preventDefault() {}}, api, shown));
        assert.deepEqual(J(got.items.map(i => i.label)), ['Couleur…', 'Étiquette…', 'Cacher']); assert.equal(got.o.title, 'Hommes');
        got.items[2].run(); assert.deepEqual(J(specK.o.p3.hide), ['Hommes'], '« Cacher » cache');
        const title = {tagName: 'text', textContent: 'Femmes et hommes', previousElementSibling: null, classList: {contains: () => false}, getAttribute: () => null, closest(sel) { return sel === 'text' ? this : null; }};
        assert.ok(P3.quickMenu({target: title, preventDefault() {}}, api, shown)); assert.deepEqual(J(got.items.map(i => i.label)), ['Plus grand', 'Plus petit', 'Taille normale']);
        got.items[0].run(); assert.equal(specK.o.tx.title.size, 1.2);
        const legT = {tagName: 'text', textContent: 'Femmes', previousElementSibling: {tagName: 'rect', getAttribute: k => (k === 'rx' ? '2' : null)}, classList: {contains: () => false}, getAttribute: () => null, closest(sel) { return sel === 'text' ? this : null; }};
        assert.ok(P3.quickMenu({target: legT, preventDefault() {}}, api, shown)); assert.deepEqual(J(got.items.map(i => i.label)), ['En bas', 'En haut', 'À droite', 'Aucune']);
        got.items[1].run(); assert.equal(specK.o.legend, 'top');
        void mk;
    });

    await t('17. fond en dégradé (deux couleurs, sens) ou en image (gardée dans le diagramme, opacité)', () => {
        const g = R.svg(cols({bg: {t: 'grad', dir: 'r', c1: '#ffeedd', c2: '#112233'}}), 600);
        assert.match(g, /<radialGradient id="(dgp3bg\d+)"[^>]*><stop offset="0" stop-color="#ffeedd"\/><stop offset="1" stop-color="#112233"\/><\/radialGradient>/);
        assert.match(g, /<rect class="dg-bg" width="100%" height="100%" fill="url\(#dgp3bg\d+\)"\/>/);
        const img = 'data:image/jpeg;base64,' + 'A'.repeat(40);
        const i = R.svg(cols({bg: {t: 'img', data: img, op: 40, name: 'grange.jpg'}}), 600);
        assert.match(i, /<image class="dgp3-bgimg" href="data:image\/jpeg;base64,A+" x="0" y="0" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" opacity="0.4"\/>/);
        assert.match(R.svg(cols({bg: {t: 'grad'}}, {bg: 'transparent'}), 600), /class="dg-bg"[^>]*fill="url/, 'même sur un fond transparent');
        assert.match(secHtml('p3-bg', cols({bg: {t: 'img'}})), /data-dgp3-bgapp[\s\S]*data-dgp3-bgfile/);
    });

    await t('18. frontières lissées sur les cartes (Douglas-Peucker)', () => {
        const side = (x0, y0, dx, dy) => Array.from({length: 20}, (_, k) => [x0 + dx * k * 5 + (k % 2 ? .3 : -.3) * dy, y0 + dy * k * 5 + (k % 2 ? .3 : -.3) * dx]);
        const pts = [...side(0, 0, 1, 0), ...side(100, 0, 0, 1), ...side(100, 100, -1, 0), ...side(0, 100, 0, -1)], d = 'M' + pts.map(q => `${q[0]} ${q[1]}`).join('L') + 'Z';
        const s1 = P3.smoothPath(d, 1.6); assert.ok(s1.length < d.length / 4, 'le zigzag de 0,6 disparaît'); assert.ok((s1.match(/L/g) || []).length <= 8, s1);
        assert.equal(P3.smoothPath('M0 0C1 1 2 2 3 3', 2), 'M0 0C1 1 2 2 3 3', 'autre chose que des segments : intact');
        const svg = `<svg><path fill="#ccc" d="${d}"/></svg>`; assert.match(P3.smoothMap(svg, 3), /stroke-linejoin="round" d="M/);
        const map = Object.keys(R.KINDS).find(k => R.KINDS[k].group === 'Cartes'); assert.ok(map);
        assert.match(secHtml('p3-smooth', {kind: map, o: {}}), /data-dgp3="smooth"/); assert.equal(secHtml('p3-smooth', cols(null)), '');
    });

    await t('19. monnaies et mesures anciennes sur l’axe (les convertisseurs « Montants et mesures »)', () => {
        assert.equal(P3.lsdShort(12 * 240 + 10 * 12 + 6), '12 l 10 s 6 d'); assert.equal(P3.lsdShort(0), '0');
        const out = R.svg(cols({unit: {k: 'lsd', base: 'l'}}, {}, [['A', 12.5], ['B', 30]]), 600); assert.ok(texts(out).some(x => /^\d+ l( 10 s)?$/.test(x)), texts(out).join('|'));
        assert.ok(texts(R.svg(cols({unit: {k: 'lsd', base: 's'}}, {}, [['A', 25], ['B', 40]]), 600)).includes('2 l'), '40 sous = 2 livres');
        const AF = sb.window.LCNDA_AUTREFOIS, regs = AF?.regions?.() || [];
        if (regs.length) { const reg = regs.find(r => r.units.some(u => u.kind === 'surf')), u = reg.units.find(x => x.kind === 'surf');
            const m = R.svg(cols({unit: {k: 'meas', reg: reg.id, u: u.id, metric: true}}, {}, [['A', 2], ['B', 4]]), 600);
            assert.ok(texts(m).some(x => x.includes(u.label.split(' ')[0]) && x.includes('≈')), 'l’unité et son équivalent');
            assert.match(secHtml('p3-unit', cols({unit: {k: 'meas'}})), /data-dgp3="unit.reg"/); }
        else console.log('  (mesures : convertisseur non chargé dans le bac à sable)');
        assert.match(secHtml('p3-unit', cols(null)), /Livres, sous, deniers/);
    });

    await t('20. avant / après : une case, l’état d’avant gardé par éditeur', () => {
        assert.match(secHtml('p3-cmp', cols(null)), /data-dgp3-cmpon/);
        assert.equal(typeof P3.cmpState.get, 'function');
        assert.match(src('assets/js/heritage-diagram-perso-plus3.js'), /data-dgp3-keep[\s\S]*data-dgp3-back/);
    });

    await t('textes traduits (assets/i18n/src/diagrammes-perso-plus3.tsv)', () => {
        const tsv = src('assets/i18n/src/diagrammes-perso-plus3.tsv').split('\n').filter(Boolean); assert.match(tsv[0], /^fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl/);
        const en = JSON.parse(src('assets/i18n/en.json')), keys = new Set(Object.keys(en.strings || en));
        for (const k of ['Catégories : ordre, noms, cachées', 'Prêt pour l’imprimeur : fond perdu de 3 mm et traits de coupe', '✕ Retirer le filtre', 'Frontières lissées', '↶ Revenir']) assert.ok(keys.has(k), k);
    });

    if (!process.env.DGP3_NOBROWSER) await browserPart();
    console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
    process.exit(failed ? 1 : 0);
})();
