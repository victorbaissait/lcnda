/* LCNDA — 📏 Unité des distances : kilomètres, miles, ou les deux (maquette validée docs/design/couleurs-lignes-distances.html, partie 2).
 * Réglages → 🎨 Look → « Thème et couleurs », à côté de la langue et de « Noms et dates » (le choix de départ suit la langue de l'app).
 *
 * « genealogie-distance-unit » = {unit: 'auto' | 'km' | 'mi', both: bool} (suit la base et les 💾 Réglages enregistrés ; défaut du site)
 *   auto (défaut) : miles quand l'app est en anglais, kilomètres sinon ; both (avancé) : « 512 km · 318 mi ».
 * Seul l'AFFICHAGE change : ce qu'on tape et ce qui est rangé reste en kilomètres et en mètres.
 *
 * Le formateur commun (aussi dans Node : require()) : window.LCNDA_DIST
 *   .unit() → 'km' | 'mi' · .both() · .km(km) « 512 km » / « 318 mi » / « 512 km · 318 mi » · .len(km) (mètres ou pieds en dessous d'1)
 *   .wrap(km, texteEnKm) : garde l'écriture d'un outil en kilomètres, et la change (ou l'ajoute) en miles ;
 *   .area(km2, texteEnKm2) : km² et ha → sq mi et acres ; .mi(km) le texte en miles seul.
 * Branché : outil de mesure de la carte (Cartes à dessiner « 📏 Règle et surface », rayon ⭕, voyage 🚗), distances entre lieux et
 * temps de trajet (app-cartes-outils-core.js), « plus loin de la maison » (suivi des animaux), diagramme « Loin de… », Plan 📏.
 */
(function (root) {
    'use strict';
    const KEY = 'genealogie-distance-unit';
    const MI = 1.609344; // km dans un mile
    const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
    const store = () => { try { return root.localStorage || null; } catch (_) { return null; } };
    const langCode = () => { try { return String(root.LCNDA_I18N?.lang || root.document?.documentElement?.lang || 'fr').slice(0, 2).toLowerCase(); } catch (_) { return 'fr'; } };
    const LOCALE = {fr: 'fr-FR', en: 'en-US', es: 'es-ES', de: 'de-DE', it: 'it-IT', pt: 'pt-PT', pl: 'pl-PL', nl: 'nl-NL'};
    const clean = v => { v = isObj(v) ? v : {}; return {unit: ['km', 'mi'].includes(v.unit) ? v.unit : 'auto', both: v.both === true}; };
    function settings() { const s = store(); if (!s) return clean({}); try { return clean(JSON.parse(s.getItem(KEY) || 'null')); } catch (_) { return clean({}); } }
    function write(v) {
        const s = store(); if (!s) return; const c = clean(v);
        if (c.unit === 'auto' && !c.both) s.removeItem(KEY); else s.setItem(KEY, JSON.stringify(c));
    }
    /** l'unité affichée : 'km' ou 'mi' (« Selon la langue » : miles en anglais) */
    const unitOf = (s = settings(), lang = langCode()) => (s.unit === 'auto' ? (lang === 'en' ? 'mi' : 'km') : s.unit);
    const nf = (n, dec, lang = langCode()) => { try { return new Intl.NumberFormat(LOCALE[lang] || lang, {maximumFractionDigits: dec, minimumFractionDigits: 0}).format(n); } catch (_) { return String(Math.round(n * 10 ** dec) / 10 ** dec); } };
    const ok = n => typeof n === 'number' && Number.isFinite(n);
    /** les textes de base, sans réglage : en km et en miles */
    function kmText(km, {lang = langCode(), small = false} = {}) {
        if (!ok(km)) return '';
        if (small && km < 1) return `${nf(Math.round(km * 1000), 0, lang)} m`;
        return `${nf(km < 10 ? Math.round(km * 10) / 10 : Math.round(km), km < 10 ? 1 : 0, lang)} km`;
    }
    function miText(km, {lang = langCode(), small = false} = {}) {
        if (!ok(km)) return '';
        const mi = km / MI;
        if (small && mi < 0.1) return `${nf(Math.max(10, Math.round(km * 3280.8399 / 10) * 10), 0, lang)} ft`;
        return `${nf(mi < 10 ? Math.round(mi * 10) / 10 : Math.round(mi), mi < 10 ? 1 : 0, lang)} mi`;
    }
    /** le texte d'une distance (km) selon le réglage */
    function fmt(km, o = {}) {
        if (!ok(km)) return '';
        const s = o.s || settings(), lang = o.lang || langCode(), u = unitOf(s, lang), small = !!o.small;
        const a = kmText(km, {lang, small}), b = miText(km, {lang, small});
        if (s.both) return u === 'mi' ? `${b} · ${a}` : `${a} · ${b}`;
        return u === 'mi' ? b : a;
    }
    /** un texte déjà écrit en km par un outil (sa précision, ses mots) : gardé tel quel en km, changé en miles, ou les deux */
    function wrap(km, metric, o = {}) {
        if (!ok(km)) return metric == null ? '' : String(metric);
        const s = o.s || settings(), lang = o.lang || langCode(), u = unitOf(s, lang), m = metric == null || metric === '' ? kmText(km, {lang, small: o.small}) : String(metric);
        if (u === 'km' && !s.both) return m;
        const b = miText(km, {lang, small: o.small !== false && /\bm$/.test(m)});
        if (s.both) return u === 'mi' ? `${b} · ${m}` : `${m} · ${b}`;
        return b;
    }
    /** une surface (km²) : en km² / ha comme l'outil l'écrit, ou en sq mi / acres */
    function areaMi(km2, lang = langCode()) {
        if (!ok(km2)) return '';
        const sq = km2 / (MI * MI);
        if (sq < 0.1) { const ac = km2 * 247.105381; return `${nf(ac, ac < 10 ? 2 : 1, lang)} acres`; }
        return `${nf(sq, sq < 10 ? 2 : 1, lang)} sq mi`;
    }
    function area(km2, metric, o = {}) {
        if (!ok(km2)) return metric == null ? '' : String(metric);
        const s = o.s || settings(), lang = o.lang || langCode(), u = unitOf(s, lang), m = metric == null ? `${nf(km2, 2, lang)} km²` : String(metric);
        if (u === 'km' && !s.both) return m;
        const b = areaMi(km2, lang);
        if (s.both) return u === 'mi' ? `${b} · ${m}` : `${m} · ${b}`;
        return b;
    }
    const API = {KEY, MI, settings, clean, write, unit: () => unitOf(), unitOf, both: () => settings().both, km: fmt, len: (km, o = {}) => fmt(km, {...o, small: true}),
        fmt, wrap, area, areaMi, kmText, miText, langCode};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_DIST = API;

    /* ═════════ Le cadre « 📏 Unité des distances » (Réglages → Thème et couleurs) ═════════ */
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (_, k) => (v && k in v ? v[k] : `{${k}}`)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const A = () => window.LCNDA_APP || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    if (window.LCNDA_UI) window.LCNDA_UI.distance = fmt; // aussi sur LCNDA_UI (le formateur commun)
    else document.addEventListener('DOMContentLoaded', () => { if (window.LCNDA_UI) window.LCNDA_UI.distance = fmt; });
    const ro = () => { try { return document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly'); } catch (_) { return false; } };
    const PANEL = 'lc-distances';
    // noms de lieux réels, aucune personne : les exemples de la maquette
    const SAMPLES = [['Limoges → Bordeaux', 181], ['La maison → l’église de Saint-Léonard', 21], ['Plus grande migration : Tulle → Paris', 412]];
    const opt = (value, cur, title, pro, con) => `<label class="cd-o"><input type="radio" name="cd_unit" value="${value}"${cur === value ? ' checked' : ''}><span><b>${esc(T(title))}</b><span class="cd-pm"><span class="cd-y">✓ ${esc(T(pro))}</span> · <span class="cd-n">✗ ${esc(T(con))}</span></span></span></label>`;
    function panelHtml() {
        if (ro()) return '';
        const s = settings();
        return `<section class="person-block-config cd" id="${PANEL}"><header><span class="eyebrow">${esc(T('APPARENCE'))}</span><h3>${esc(T('📏 Unité des distances'))}</h3>
            <p>${esc(T('Vaut pour l’outil de mesure de la carte, les distances entre lieux, les « à … de la maison » et les diagrammes qui en montrent. Ce que tu tapes et ce qui est rangé reste en kilomètres.'))}</p></header>
            <div class="cd-card"><div class="cd-row"><div class="cd-opts" role="radiogroup" aria-label="${esc(T('Unité des distances'))}">
                ${opt('auto', s.unit, 'Selon la langue de l’app', 'miles pour l’anglais américain, km ailleurs, rien à régler', 'un Anglais du Royaume-Uni voit aussi des miles')}
                ${opt('km', s.unit, 'Kilomètres', 'comme en France et presque partout', 'moins parlant pour un proche américain')}
                ${opt('mi', s.unit, 'Miles', 'comme aux États-Unis et au Royaume-Uni', 'peu habituel en France')}
                <details class="cd-adv"${s.both ? ' open' : ''}><summary>${esc(T('⚙️ Réglages avancés ▸'))}</summary>
                    <label class="cd-chk"><input type="checkbox" data-cd="both"${s.both ? ' checked' : ''}><span>${esc(T('Montrer les deux (« 512 km · 318 mi »)'))}<span class="cd-pm"><span class="cd-y">✓ ${esc(T('chacun lit son unité'))}</span> · <span class="cd-n">✗ ${esc(T('plus long à lire'))}</span></span></span></label>
                </details></div>
                <div class="cd-prev" aria-live="polite"><div class="cd-t">${esc(T('Aperçu'))}</div><div data-cd-pv data-i18n-off></div></div></div></div>
        </section>`;
    }
    const box = () => document.getElementById(PANEL);
    function preview() {
        const b = box(); if (!b) return;
        const s = settings(), lg = langCode();
        b.querySelector('[data-cd-pv]').innerHTML = SAMPLES.map(([t, k]) => `<div class="cd-p">${esc(T(t))} : <b>${esc(fmt(k, {s, lang: lg}))}</b></div>`).join('')
            + (s.unit === 'auto' ? `<div class="cd-p cd-note">${esc(lg === 'en' ? T('App en anglais → miles') : T('App en français → km'))}</div>` : '');
    }
    function sync() {
        const b = box(); if (!b) return; const s = settings();
        b.querySelectorAll('input[name="cd_unit"]').forEach(i => { i.checked = i.value === s.unit; });
        const c = b.querySelector('[data-cd="both"]'); if (c) c.checked = s.both;
        preview();
    }
    let tm = null;
    const announce = () => { clearTimeout(tm); tm = setTimeout(() => { try { window.dispatchEvent(new CustomEvent('lcnda:distances', {detail: settings()})); } catch (_) {} }, 50); };
    function change(label, next) {
        const fn = () => write(next), after = () => { sync(); announce(); };
        if (A().undoLocalChange) A().undoLocalChange(label, [KEY], fn, after); else { fn(); A().toast?.(label); }
        window.LCNDA_UI?.settingsRebase?.(); // le message a déjà son « ↶ Annuler » : pas de second « Réglage changé »
        after();
    }
    const NAMES = {auto: 'Selon la langue de l’app', km: 'Kilomètres', mi: 'Miles'};
    function bind(b) {
        if (b.dataset.cdBound) return; b.dataset.cdBound = '1';
        b.addEventListener('change', e => {
            const x = e.target, s = settings();
            if (x.name === 'cd_unit') return change(T('Distances : {what}', {what: T(NAMES[x.value] || x.value)}), {...s, unit: x.value});
            if (x.dataset.cd === 'both') return change(x.checked ? T('Distances : les deux unités') : T('Distances : une seule unité'), {...s, both: x.checked});
        });
    }
    function mount() { const b = box(); if (!b) return; if (ro()) { b.remove(); return; } bind(b); sync(); }
    window.addEventListener('storage', e => { if (e.key === KEY) sync(); });
    window.addEventListener('lcnda:distances', () => sync());
    ext.designPanels = ext.designPanels || [];
    ext.designPanels.push(() => panelHtml());
    ext.afterDesign = ext.afterDesign || [];
    ext.afterDesign.push(() => mount());
    // « Chercher un réglage… » trouve la page par ces mots (app-maintenance.js garde les siens)
    const words = () => { const k = ext.maintKeywords; if (k && typeof k.look_theme === 'string' && !/kilomètres/.test(k.look_theme)) k.look_theme += ' unité des distances kilomètres miles km mi'; };
    words(); document.addEventListener('DOMContentLoaded', () => setTimeout(words, 0));
    ext.distances = {panelHtml, mount, sync, preview};
})(typeof window !== 'undefined' ? window : globalThis);
