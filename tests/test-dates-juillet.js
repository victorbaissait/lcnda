'use strict';
/**
 * 📅 « 14 juillet » n'est pas le 14 juin : juin et juillet commencent par les mêmes trois lettres.
 *   node tests/test-dates-juillet.js     (sans navigateur ni PHP, moins d'une seconde)
 * Les cinq outils qui lisent une date tapée en toutes lettres, avec leur vrai code, sur les douze mois (entiers et abrégés) :
 *  1. ⏳ le compte à rebours du bureau et du tableau de bord (heritage-desk-widgets.js, toIso) ;
 *  2. 🎉 la prochaine cousinade (heritage-widgets-nouveaux.js : le widget dessiné, avec « samedi 14 juillet 2040 ») ;
 *  3. 🎭 le calendrier des représentations (heritage-oeuvres-fiches.js, OE.frDate) ;
 *  4. 🎞️ le « Récit d'une vie » (heritage-slideshow.js : la date dite dans une autre langue, et l'âge au décès dans toutes) ;
 *  5. 🪪 le contrôle d'identité d'une succession (heritage-successoral-plus8-core.js, parseDate et cmpField).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const JS = path.join(__dirname, '..', 'assets/js');
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', String(e && e.message || e).split('\n').slice(0, 6).join('\n  ')); } };

/** une page vide : ce que ces fichiers demandent au chargement, rien de plus */
function page(app = {}, more = {}) {
    const el = () => ({addEventListener() {}, append() {}, appendChild() {}, remove() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [], closest: () => null, dataset: {}, style: {}, classList: {add() {}, remove() {}, toggle() {}, contains: () => false}});
    const store = {}, localStorage = {getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }};
    const win = {LCNDA_EXT: {}, localStorage, addEventListener() {}, matchMedia: () => ({matches: false, addEventListener() {}}), LCNDA_APP: {plural: (n, one, many) => `${n} ${n > 1 ? (many || `${one}s`) : one}`, toast() {}, api: async () => ({}), ...app}, ...more};
    const document = {...el(), readyState: 'complete', head: el(), body: el(), documentElement: el(), createElement: el, getElementById: () => null};
    const ctx = vm.createContext({window: win, document, localStorage, console, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, URL, Intl, navigator: {}, CSS: {escape: s => s}, Event: class {}, CustomEvent: class {}, Audio: class {}, MutationObserver: class { observe() {} disconnect() {} }, location: {href: 'http://x/'}});
    ctx.globalThis = ctx;
    return {win, document, load: (...files) => { files.forEach(f => vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, {filename: f})); return win; }};
}
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const p2 = n => String(n).padStart(2, '0');
const iso = d => (d ? `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}` : '');
/** lire(texte) → AAAA-MM-JJ : les douze mois, entiers, abrégés, en capitales, et le 1er du mois */
const douzeMois = lire => MOIS.forEach((m, i) => {
    const mo = p2(i + 1);
    for (const x of [`14 ${m} 1954`, `14 ${COURTS[i]} 1954`, `14 ${m.toUpperCase()} 1954`, `14/${mo}/1954`]) assert.equal(lire(x), `1954-${mo}-14`, x);
    assert.equal(lire(`1er ${m} 1954`), `1954-${mo}-01`, `1er ${m} 1954`);
});

(async () => {
    await t('⏳ compte à rebours : les douze mois (« 14 juillet 2027 » est bien en juillet)', () => {
        const {toIso} = page().load('heritage-desk-widgets.js').LCNDA_EXT.deskWidgets;
        assert.equal(toIso('14 juillet 2027'), '2027-07-14'); assert.equal(toIso('le 14 juin 2027'), '2027-06-14');
        douzeMois(toIso);
        for (const x of ['31 juin 2027', '14 brumaire 2027', 'bientôt', '']) assert.equal(toIso(x), '', x);
    });
    await t('🎉 prochaine cousinade : « samedi 14 juillet 2040 » s’affiche en juillet, les douze mois aussi', async () => {
        const boxes = {}, P = page({card: (i, title, sub, body) => { const id = /id="([^"]+)"/.exec(body)[1]; boxes[id] = {dataset: {}, innerHTML: '', closest: () => null, addEventListener() {}}; return body; }});
        P.document.getElementById = id => boxes[id] || null;
        const W = P.load('heritage-widgets-nouveaux.js').LCNDA_EXT.dashboard.wn_cousinade;
        const vu = async date_text => {
            P.win.LCNDA_APP.api = async () => ({items: [{id: 1, title: 'Cousinade', date_text, yes: 0, waiting: 0, invited: 0}]});
            const id = /id="([^"]+)"/.exec(W.render(0, {}, 1))[1]; await new Promise(r => setTimeout(r, 5));
            return (/<p class="muted">([^<]*)<\/p>/.exec(boxes[id].innerHTML) || [])[1];
        };
        assert.equal(await vu('samedi 14 juillet 2040'), '14 juillet 2040');
        for (let i = 0; i < 12; i++) for (const m of [MOIS[i], COURTS[i]]) assert.equal(await vu(`samedi 14 ${m} 2040`), `14 ${MOIS[i]} 2040`, m);
    });
    await t('🎭 représentations : les douze mois dans le calendrier', () => {
        const rang = f => (f === 'heritage-artist.js' ? 0 : f === 'heritage-artist-fields.js' ? 1 : 2);
        const base = fs.readdirSync(JS).filter(f => /^heritage-artist.*\.js$/.test(f)).sort((a, b) => rang(a) - rang(b) || a.localeCompare(b));
        const {frDate} = page().load(...base, 'heritage-oeuvres.js', 'heritage-oeuvres-fiches.js').LCNDA_ART.oeuvres;
        douzeMois(x => { const d = frDate(x); return d ? `${d.y}-${p2(d.m + 1)}-${p2(d.d)}` : ''; });
    });
    await t('🎞️ Récit d’une vie : la date dans une autre langue, et l’âge au décès', () => {
        const LCNDA_I18N = {lang: 'en', t: (s, v) => String(s).replace(/ \((jour|mois|année)\)$/, '').replace(/\{(\w+)\}/g, (m, k) => v?.[k] ?? m), fmtDate: (d, o) => new Intl.DateTimeFormat('en', o).format(d)};
        const S = page({}, {LCNDA_I18N}).load('heritage-slideshow.js').LCNDA_EXT.slideshowInternals;
        douzeMois(x => iso(S.fullDate(x)));
        assert.equal(S.whenOf({date_text: '14 juillet 1925'}), 'le July 14, 1925'); assert.equal(S.whenOf({date_text: '14 juin 1925'}), 'le June 14, 1925');
        // né le 20 juin 1890, mort le 14 juillet 1950 : 60 ans (59 quand juillet était lu juin)
        const b = S.fullDate('20 juin 1890'), d = S.fullDate('14 juillet 1950');
        assert.equal(d.getFullYear() - b.getFullYear() - (d.getMonth() < b.getMonth() || (d.getMonth() === b.getMonth() && d.getDate() < b.getDate()) ? 1 : 0), 60);
    });
    await t('🪪 contrôle d’identité : les douze mois ; le 14 juin et le 14 juillet ne sont pas la même naissance', () => {
        const C = require('../assets/js/heritage-successoral-plus8-core.js');
        douzeMois(C.parseDate);
        MOIS.forEach((m, i) => assert.equal(C.parseDate(`${m} 1954`), `1954-${p2(i + 1)}`, m));
        assert.equal(C.cmpField('birth', '14 juin 1954', '14 juillet 1954'), 'gap'); assert.equal(C.cmpField('birth', '14/07/1954', '14 juillet 1954'), 'same');
    });
    console.log(`\n${count} réussi(s), ${failed} échoué(s)`); process.exit(failed ? 1 : 0);
})();
