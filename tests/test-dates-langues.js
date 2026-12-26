'use strict';
/**
 * 🌐 Les dates et les nombres dans la langue de l'écran, et des exemples de dates que l'app sait lire.
 *   node tests/test-dates-langues.js     (sans navigateur ni PHP, quelques secondes)
 *  1. « Je ne comprends pas cette date (exemples : …) » : dans les 32 langues, chaque exemple donné est redonné au lecteur qui vient
 *     de refuser la date (cinq messages, cinq lecteurs, leur vrai code) : il doit le comprendre, et y lire la même date qu'en français ;
 *  2. LCNDA_I18N.intlLocale() sans code : la langue de l'écran, comme locale() (elle rendait toujours « fr-FR ») ;
 *  3. les vrais écrans dessinés dans les 32 langues : compte à rebours, ancêtres près d'ici, lieux à photographier (tableau de bord),
 *     parts et montants d'une succession, épaisseur du trait, horloge du haut, pays des anciens noms de lieux. En français, rien n'a changé.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const JS = path.join(__dirname, '..', 'assets/js');
const I = require('../assets/js/app-i18n.js');
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', String(e && e.message || e).split('\n').slice(0, 12).join('\n  ')); } };

/** une page vide : ce que ces fichiers demandent au chargement, rien de plus (comme tests/test-dates-juillet.js) */
function page(app = {}, more = {}) {
    const el = () => ({addEventListener() {}, append() {}, appendChild() {}, remove() {}, setAttribute() {}, removeAttribute() {}, querySelector: () => null, querySelectorAll: () => [], closest: () => null, dataset: {}, style: {setProperty() {}, removeProperty() {}}, classList: {add() {}, remove() {}, toggle() {}, contains: () => false}, innerHTML: '', isConnected: true});
    const store = {}, localStorage = {getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }};
    const boxes = {}, card = (i, title, sub, body) => { const id = /id="([^"]+)"/.exec(body)[1]; boxes[id] = {...el(), dataset: {}}; return body; };
    const win = {LCNDA_EXT: {}, localStorage, addEventListener() {}, matchMedia: () => ({matches: false, addEventListener() {}}), LCNDA_APP: {plural: (n, one, many) => `${n} ${n > 1 ? (many || `${one}s`) : one}`, toast() {}, card, empty: x => `<p>${x}</p>`, api: async () => ({}), state: {}, ...app}, ...more};
    const document = {...el(), readyState: 'complete', head: el(), body: el(), documentElement: el(), createElement: el, getElementById: id => boxes[id] || null};
    const ctx = vm.createContext({window: win, document, localStorage, console, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, URL, Intl, navigator: {}, CSS: {escape: s => s}, Event: class {}, CustomEvent: class {}, MutationObserver: class { observe() {} disconnect() {} },
        addEventListener() {}, HTMLElement: class {}, HTMLInputElement: class { get value() { return ''; } set value(v) {} }}); // (les trois derniers : app-ui.js)
    ctx.globalThis = ctx;
    /** dessine un widget du tableau de bord et rend ce qu'il montre */
    const widget = async (w, config = {}) => { const id = /id="([^"]+)"/.exec(w.render(0, {config}, 1))[1]; for (let i = 0; i < 50 && !boxes[id].innerHTML; i++) await new Promise(r => setTimeout(r, 1)); return boxes[id].innerHTML; };
    return {win, document, widget, load: (...files) => { files.forEach(f => vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, {filename: f})); return win; }};
}

/* ═════ 1. Les cinq messages, et le lecteur de chacun ═════ */
const LISTE = s => { const m = /\([^:()]*:\s?([^()]*)\)/.exec(s); return m ? m[1].split(', ') : []; }; // « (exemples : a, b, c) »
const CITES = s => [...s.matchAll(/„([^“”]+)[“”]|“([^”]+)”|«([^»]+)»|»([^«]+)«|”([^”]+)”|‘([^’]+)’/g)].map(m => m.slice(1).find(Boolean).trim()); // « a » ou « b »
const DATE_2027 = 'Je ne comprends pas cette date : écris par exemple « 14 juillet 2027 » ou « 14/07/2027 ».';
const lecteurs = async () => {
    const UI = page().load('app-ui.js').LCNDA_UI, desk = page().load('heritage-desk-widgets.js').LCNDA_EXT.deskWidgets;
    const LCNDA_SHEET = require('../assets/js/app-tableur-engine.js'), acte = page({}, {LCNDA_SHEET}).load('app-archives-parlent-core.js').LCNDA_ARCHIVES_PARLENT;
    const autrefois = require('../assets/js/app-autrefois-engine.js');
    const P = page(), rebours = P.load('heritage-widgets-nouveaux.js').LCNDA_EXT.dashboard.wn_rebours;
    return [
        {msg: 'Je ne comprends pas cette date (exemples : 7 mai 1925, vers 1784, an II).', ex: LISTE, n: 3, lire: x => { const r = UI.readDate(x); return r && r.ok ? r.k : null; }},
        {msg: 'Je ne comprends pas cette date (exemples : 7 mai 1812, vers 1784, an II).', ex: LISTE, n: 3, lire: x => { const r = acte.date(x); return r ? [r.y, r.m || 0, r.d || 0, r.kind].join(' ') : null; }},
        {msg: DATE_2027, ex: CITES, n: 2, lire: async x => (/<p class="muted">([^<]*)<\/p>/.exec(await P.widget(rebours, {own: true, label: 'X', date: x})) || [])[1] || null},
        {msg: `⛔ ${DATE_2027}`, ex: CITES, n: 2, lire: x => desk.toIso(x) || null},
        {msg: 'je ne comprends pas cette date (exemples : 12 thermidor an II, 14 juillet 1794, 14/07/1794)', ex: LISTE, n: 3, lire: x => { const r = autrefois.republican(x); return r.ok ? r.text : null; }},
    ];
};

(async () => {
    const autres = I.CODES.filter(c => c !== 'fr'), dico = c => JSON.parse(fs.readFileSync(path.join(__dirname, '..', `assets/i18n/${c}.json`), 'utf8'));
    const L = await lecteurs(), dit = Object.fromEntries(L.map(x => [x.msg, {}]));
    for (const c of autres) { const d = dico(c); I.provide(c, {_meta: d._meta}); L.forEach(x => { dit[x.msg][c] = d[x.msg]; }); } // (le reste du dictionnaire ne sert pas ici)
    for (const x of L) await t(`« ${x.msg.slice(0, 62)}… » : ses exemples sont compris dans les 32 langues`, async () => {
        const fr = []; for (const e of x.ex(x.msg)) fr.push(await x.lire(e));
        assert.equal(fr.length, x.n); assert.ok(fr.every(Boolean), 'en français : ' + JSON.stringify(fr));
        const faux = [];
        for (const c of autres) {
            const s = dit[x.msg][c]; if (typeof s !== 'string') { faux.push(`${c} : pas traduit`); continue; }
            const ex = x.ex(s), lu = []; for (const e of ex) lu.push(await x.lire(e));
            if (JSON.stringify(lu) !== JSON.stringify(fr)) faux.push(`${c} : ${s}`);
        }
        assert.deepEqual(faux, [], `${faux.length} langue(s) donnent un exemple que l’app refuse`);
    });

    /* ═════ 2 et 3. La langue de l'écran ═════ */
    const partout = async fn => { const faux = []; for (const c of I.CODES) { I.setLang(c, {persist: false, silent: true}); try { await fn(c, I.locale()); } catch (e) { faux.push(`${c} : ${String(e.message).split('\n').slice(0, 6).join(' ')}`); } } I.setLang('fr', {persist: false, silent: true}); assert.deepEqual(faux, []); };
    const LCNDA_I18N = I, jour = (loc, o = {}) => new Intl.DateTimeFormat(loc, {day: 'numeric', month: 'long', year: 'numeric', ...o}).format(new Date(2040, 6, 14)), nb = (n, loc, o) => new Intl.NumberFormat(loc, o).format(n);
    await t('intlLocale() sans code : la langue de l’écran ; avec un code : celle demandée', () => partout((c, loc) => {
        assert.equal(I.intlLocale(), loc); assert.equal(I.intlLocale(c), loc); assert.equal(I.intlLocale('fr'), 'fr-FR'); assert.equal(I.intlLocale('de'), 'de-DE');
        assert.equal(loc.slice(0, 2), c === 'lb' ? loc.slice(0, 2) : c);
    }));
    await t('⏳ compte à rebours du tableau de bord : « 14. Juli 2040 », « 14 July 2040 », « 14. července 2040 »', async () => {
        const P = page({}, {LCNDA_I18N}), W = P.load('heritage-widgets-nouveaux.js').LCNDA_EXT.dashboard.wn_rebours, connus = {fr: '14 juillet 2040', de: '14. Juli 2040', en: '14 July 2040', cs: '14. července 2040', fi: '14. heinäkuuta 2040', el: '14 Ιουλίου 2040', it: '14 luglio 2040'};
        await partout(async (c, loc) => { const h = await P.widget(W, {own: true, label: 'X', date: '14 juillet 2040'}); assert.ok(h.includes(`<p class="muted">${jour(loc)}</p>`), h); if (connus[c]) assert.equal(jour(loc), connus[c]); });
    });
    await t('📍 ancêtres près d’ici et 📷 lieux à photographier : kilomètres et nombres (« 3,3 km » en français, « 3.3 km » en anglais)', async () => {
        const lieux = [[3.26, 3.3], [9.96, 10], [42.4, 42], [1234.5, 1235]], P = page({api: async (_, q) => (q.w === 'pres' ? {center: {name: 'Tulle'}, total: 4, people: 12345, items: lieux.map(([km], i) => ({k: 'births', t: 'A', pl: 'B', y: 1800, p: i + 1, km}))}
            : {total: 4, center: {name: 'Tulle'}, near20: 0, items: lieux.map(([km], i) => ({id: i + 1, name: 'B', km, count: 1, who: [{name: 'A'}]}))})}, {LCNDA_I18N});
        const D = P.load('heritage-widgets-nouveaux.js', 'heritage-widgets-nouveaux3.js').LCNDA_EXT.dashboard;
        await partout(async (c, loc) => {
            const a = await P.widget(D.wn_pres, {place: 1}), b = await P.widget(D.w3_lieux, {place: 1});
            for (const [, vu] of lieux) { const km = `${nb(vu, loc)} km`; assert.ok(a.includes(`<span class="wn-km">${km}</span>`), `${km} : ${a.slice(0, 900)}`); assert.ok(b.includes(km), `${km} : ${b.slice(0, 900)}`); }
            assert.ok(a.includes(`${nb(12345, loc)} personnes`), a.slice(0, 200));
            if (c === 'fr') assert.ok(a.includes('3,3 km') && a.includes('42 km')); if (c === 'en') assert.ok(a.includes('3.3 km') && a.includes('12,345 '));
        });
    });
    await t('⚖️ succession : les parts et les montants (« 33,33 % » et « 90 000 € » en français, « 33.33 % » et « €90,000 » en anglais)', async () => {
        const C = require('../assets/js/heritage-successoral-core.js'), X = require('../assets/js/heritage-successoral-droit-core.js');
        const qui = (id, first, birth, death) => ({id, first, last: 'MAZAUD', gender: 'male', birth: {date: birth, year: Number(birth.slice(0, 4))}, death: death ? {date: death, year: Number(death.slice(0, 4))} : null, status: death ? 'deceased' : 'living', dead_event: !!death, children_status: 'complete'});
        const graph = {persons: {1: qui(1, 'Jean', '1930-01-01', '2020-05-04'), 2: qui(2, 'Paul', '1955-01-01'), 3: qui(3, 'Luc', '1957-01-01'), 4: qui(4, 'Rémi', '1959-01-01')}, parents: [2, 3, 4].map(child => ({child, parent: 1, rel: 'biological'})), unions: []};
        const R = C.compute(graph, {deceasedId: 1, deathDate: '2020-05-04'}), P = page({}, {LCNDA_I18N, LCNDA_SUCC_CORE: C, LCNDA_SUCC_DROIT: X}), ext = P.load('heritage-successoral-droit.js').LCNDA_EXT;
        ext.succPlus4 = {droitPrefill: () => ({net: '90000'})};
        await partout(async (c, loc) => {
            const body = {innerHTML: '', isConnected: true, querySelector: () => null, querySelectorAll: () => []}; ext.succDroit.tabDroit(body, {id: 1, graph, overrides: {}, death_iso: '2020-05-04', state: 'ouvert', options: {}}, R);
            const part = `${nb(33.33, loc)} %`, euros = nb(90000, loc, {style: 'currency', currency: 'EUR', maximumFractionDigits: 0});
            assert.ok(body.innerHTML.includes(part), part); assert.ok(body.innerHTML.includes(euros), euros);
            if (c === 'fr') assert.equal(part, '33,33 %'); if (c === 'en') assert.equal(part, '33.33 %');
        });
    });
    await t('✏️ épaisseur du trait des icônes : « 1,5 » en français, « 1.5 » en anglais', async () => {
        const P = page({reglagesA: () => true, api: async () => ({})}, {LCNDA_I18N}); P.win.localStorage.setItem('genealogie-look-plus', JSON.stringify({icw: 1.5}));
        const ext = P.load('app-look-nav.js').LCNDA_EXT;
        await partout((c, loc) => { const h = ext.designPanels.map(f => f()).join(''), vu = (/data-lnv-icw-out>([^<]*)</.exec(h) || [])[1]; assert.equal(vu, nb(1.5, loc)); if (c === 'fr') assert.equal(vu, '1,5'); if (c === 'en') assert.equal(vu, '1.5'); });
    });
    await t('⌚ heure et date de la barre du haut, dans la langue de l’app : « Samstag, 26. Dezember 2026 », et la date hégirienne sans reste de « AH »', async () => {
        const {clock} = page({}, {LCNDA_I18N}).load('app-carres.js').LCNDA_EXT.carres, H = {...clock.RECT_DEF, time: false, cal: 'islamic'};
        await partout((c, loc) => {
            const now = Date.UTC(2026, 11, 26, 12), {long} = clock.rectInner(H, now), veut = [new Intl.DateTimeFormat(loc, {month: 'long'}).format(now), new Intl.DateTimeFormat(loc, {weekday: 'long'}).format(now)];
            assert.ok(long.toLocaleLowerCase(loc).includes(veut[1].toLocaleLowerCase(loc)), `${veut[1]} : ${long}`); if (['fr', 'de', 'en', 'es', 'it', 'nl', 'sv'].includes(c)) assert.ok(long.includes(veut[0]), `${veut[0]} : ${long}`);
            const heg = long.split(' · ').pop(); assert.match(heg, /1448.* \(hég\.\)$/u); assert.doesNotMatch(heg, /\b(AH|EH|E|H|MF)\b|Ε\.Ε\.|Hicri/u, heg);
        });
    });
    await t('🗺 anciens noms de lieux : le pays dans la langue de l’écran (« Slowakei », « Slovakia », « Slovaquie »)', async () => {
        const P = page({}, {LCNDA_I18N}), ext = P.win.LCNDA_EXT; ext.telechJ = {gazetteer: async () => [{name: 'Presbourg', now: 'Bratislava', cc: 'SK', lat: 48.14, lon: 17.11, from: 1800, to: 1919, src: 'Wikidata', q: 'Q1780'}], load: async () => null};
        P.load('noms-lieux-monde.js'); await ext.nomsLieuxMonde.ensure();
        const connus = {fr: 'Slovaquie', de: 'Slowakei', en: 'Slovakia', es: 'Eslovaquia', sk: 'Slovensko'};
        await partout((c, loc) => { const [r] = ext.nomsLieuxMonde.provider('Presbourg'), pays = new Intl.DisplayNames([loc, 'fr'], {type: 'region'}).of('SK'); assert.equal(r?.label, `🗺 Presbourg → Bratislava (${pays})`); if (connus[c]) assert.equal(pays, connus[c]); });
    });
    console.log(`\n${count} réussi(s), ${failed} échoué(s)`); process.exit(failed ? 1 : 0);
})();
