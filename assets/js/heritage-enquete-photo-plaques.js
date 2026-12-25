/* LCNDA — 🔎 Enquête photo : 🚘 lire une plaque d'immatriculation, ⚓ une coque de bateau, ✈ une immatriculation d'avion.
 *
 * On tape ce qu'on lit, même en partie (« 75 », « ? 1234 AB », « AB-12? -CD ») : l'app dit les pays, la région, l'époque et les
 * couleurs possibles, donc une fourchette de dates. Les faits : heritage-enquete-photo-plaques-data.js (LCNDA_EXT.plaquesData, chacun
 * avec son lien ↗). Les codes de lieu en plus (Kreise, provinces, cantons… : Wikidata P395, CC0) et les photos de plaques (Commons,
 * licence de chaque image) : le pack tv-plates, lu par la galerie (heritage-enquete-photo-galeries.js, famille « plates » : meta.codes).
 *
 * Règles :
 *  - JAMAIS de recherche du propriétaire (ni lien, ni fichier, ni service) : une plaque sert à dater et à situer une photo.
 *  - Rien n'est envoyé à Internet : tout se calcule ici ; ce qu'on lit devient un indice de l'enquête (la base de cet ordinateur).
 *  - Une vieille plaque peut être sur une voiture de collection photographiée récemment : on le dit, avec des indices pour décider ;
 *    l'indice garde seulement « pas avant », et « pas après » quand la personne dit que la photo est d'époque.
 *  - Mode consultation et invités du réseau : on lit, rien ne s'écrit, rien ne s'installe.
 * Les dessins de plaques : SVG fait ici (couleurs et format seulement — aucun logo, aucun emblème).
 * window.LCNDA_EXT.enquetePhotoPlaques = {open, has, AIDES, readPlate, readBoat, readAir, matchDesigns, drawPlate, drawDesign, parseShape, filterSystems, packCodes}
 * Essai : tests/test-plaques.js.
 */
(function () {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const D = () => ext.plaquesData || {};
    const G = () => ext.enquetePhotoGalleries || null;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const link = (u, n) => (UI().extLink ? UI().extLink(u, n) : `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">↗ ${esc(n)}</a>`);
    const kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    const NOW = new Date().getFullYear();
    const OLD_AFTER = 25; // une plaque d'un système fini depuis plus de 25 ans : peut-être une voiture de collection

    /* ═════ les noms des pays (traduits par le navigateur ; les pays disparus : OLD_CC) ═════ */
    let names = null;
    function countryName(cc) {
        if (!cc) return '';
        if (D().OLD_CC?.[cc]) return T(D().OLD_CC[cc]);
        try { names = names || new Intl.DisplayNames([window.LCNDA_I18N?.lang || 'fr', 'fr'], {type: 'region'}); return names.of(cc.toUpperCase()) || cc.toUpperCase(); } catch (_) { return cc.toUpperCase(); }
    }
    const Y = y => String(y); // une année : jamais « 1 950 » (T met des espaces dans les grands nombres)
    const period = (f, t) => (f && t ? T('{a} à {b}', {a: Y(f), b: Y(t)}) : f ? T('depuis {a}', {a: Y(f)}) : t ? T('jusqu’en {b}', {b: Y(t)}) : T('toutes époques'));

    /* ═════ les codes du pack tv-plates (Wikidata P395) : {cc: {code: [[nom, de, à, q]]}}, et les ovales des pays ═════ */
    let pack = {codes: null, installed: false, n: 0, loading: null};
    function packCodes(force = false) {
        if (pack.loading && !force) return pack.loading;
        const g = G(); if (!g?.load) { pack = {codes: {}, installed: false, n: 0, loading: Promise.resolve(null)}; return pack.loading; }
        pack.loading = g.load('plates').then(data => {
            const by = {}; let n = 0;
            (Array.isArray(data?.meta?.codes) ? data.meta.codes : []).forEach(r => {
                if (!Array.isArray(r)) return; const [code, name, cc, from, to, q] = r; if (!code || !cc || !/^[a-z]{2}$/.test(cc)) return;
                const k = String(code).toUpperCase().replace(/[\s.\-]/g, ''); if (!/^[A-Z0-9ÄÖÜ]{1,4}$/.test(k)) return;
                ((by[cc] = by[cc] || {})[k] = by[cc][k] || []).push([String(name || ''), Number.isFinite(from) ? from : null, Number.isFinite(to) ? to : null, q || '']); n++;
            });
            pack = {...pack, codes: by, installed: !!data?.installed, n, rows: (data?.rows || []).length};
            return pack;
        }).catch(() => { pack = {...pack, codes: {}, installed: false, n: 0}; return pack; });
        return pack.loading;
    }
    window.addEventListener('lcnda:installs-changed', () => { pack.loading = null; });

    /* ═════ les formats : « L2 D3 L2 » → groupes ═════ */
    const shapeCache = {};
    function parseShape(s) {
        if (shapeCache[s]) return shapeCache[s];
        const out = String(s || '').split(' ').filter(Boolean).map(tok => {
            let opt = false; if (tok.length > 1 && tok.endsWith('?')) { opt = true; tok = tok.slice(0, -1); }
            let m;
            if ((m = /^([LDA])(\d)(?:-(\d))?$/.exec(tok))) { const min = Number(m[2]), max = Number(m[3] || m[2]); return {t: m[1], min: Math.max(1, min), max, opt: opt || min === 0}; }
            if (tok.startsWith('=')) { const lit = tok.slice(1); return {t: '=', lit, min: lit.length, max: lit.length, opt}; }
            if (tok.startsWith('C:')) { const table = tok.slice(2), tb = D().TABLES?.[table]; return {t: 'C', table, min: 1, max: tb ? (table === 'fr-dep' ? 3 : table === 'fr-1901' ? 1 : table === 'de-1906' ? 3 : 2) : 3, opt}; }
            if (tok.startsWith('R:')) { return {t: 'R', re: new RegExp(tok.slice(2)), min: 1, max: 8, opt}; }
            return {t: '=', lit: tok, min: tok.length, max: tok.length, opt};
        });
        shapeCache[s] = out; return out;
    }
    const CLS = {L: /^[A-Z?]+$/, D: /^[0-9?]+$/, A: /^[A-Z0-9?]+$/};
    const qre = s => new RegExp('^' + s.replace(/[.*+^${}()|[\]\\]/g, '\\$&').replace(/\?/g, '.') + '$');
    /** les lieux d'un code (table livrée, ou le pack pour ce pays) : [[nom, de, à]] ; null : code inconnu ; 'shape' : pas de liste (pack absent) */
    function codePlaces(g, sys, piece) {
        const tb = D().TABLES?.[g.table];
        const lookup = code => (tb ? (tb.re.test(code) ? tb.get(code) : null) : (pack.codes?.[g.table]?.[code] || null));
        if (!tb && !/^[A-ZÄÖÜ]{1,3}$/.test(piece.replace(/\?/g, 'A'))) return null;
        if (piece.includes('?')) { // un caractère illisible : tous les codes qui vont
            if ((piece.match(/\?/g) || []).length > 2) return !tb && !pack.installed ? 'shape' : null;
            const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
            const keys = tb ? piece.split('').reduce((acc, ch) => acc.flatMap(a => (ch === '?' ? [...ABC].map(x => a + x) : [a + ch])), [''])
                : Object.keys(pack.codes?.[g.table] || {}).filter(k => qre(piece).test(k));
            const seen = new Set(), hits = [];
            keys.forEach(k => (lookup(k) || []).forEach(r => { const key = `${r[0]}|${r[1]}|${r[2]}`; if (seen.has(key) || hits.length >= 8) return; seen.add(key); hits.push([tb ? r[0] : `${k} : ${r[0]}`, r[1], r[2]]); }));
            return hits.length ? hits : (!tb && !pack.installed ? 'shape' : null);
        }
        const r = lookup(piece); if (r) return r;
        return !tb && !pack.installed ? 'shape' : null;
    }
    function fits(g, piece, sys) {
        if (g.t === '=') return qre(piece).test(g.lit) ? {ok: true} : null;
        if (g.t === 'R') { if (piece.includes('?')) return /^[A-Z0-9?]+$/.test(piece) ? {ok: true, fuzzy: true} : null; return g.re.test(piece) ? {ok: true} : null; }
        if (g.t === 'C') { const pl = codePlaces(g, sys, piece); return pl ? {ok: true, places: pl === 'shape' ? null : pl, shape: pl === 'shape'} : null; }
        return CLS[g.t].test(piece) ? {ok: true} : null;
    }
    /** l'entrée → des morceaux (séparés par espace, tiret, point) ; « ? » seul, « * », « … » : des groupes illisibles (zéro ou plus) */
    function chunksOf(input) {
        return String(input || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[…*]/g, ' * ').replace(/[·.\-_/,;:]+/g, ' ').trim().split(/\s+/).filter(Boolean)
            .map(c => (/^\?+$/.test(c) || c === '*' ? {wild: true} : {s: c.replace(/[^A-Z0-9?]/g, '')})).filter(c => c.wild || c.s);
    }
    /** essaie un système : toutes les façons de poser les morceaux sur les groupes ; la meilleure */
    function matchSystem(sys, chunks) {
        const gs = parseShape(sys.s); if (!gs.length) return null;
        let best = null;
        const rec = (gi, ci, off, acc, sc, wild) => {
            if (best && best.sc >= 100) return;
            if (ci >= chunks.length) {
                const rest = gs.slice(gi); if (rest.some(g => !g.opt)) return;
                if (!best || sc > best.sc) best = {sc, acc: acc.slice(), wild}; return;
            }
            const c = chunks[ci];
            if (c.wild) { if (c.implicit) rec(gi, ci + 1, 0, acc, sc, true); for (let k = gi; k < gs.length; k++) rec(k + 1, ci + 1, 0, acc.concat(gs.slice(gi, k + 1).map(g => ({g, piece: '', unknown: true}))), sc, true); return; }
            if (gi >= gs.length) return;
            const g = gs[gi], rest = c.s.slice(off);
            if (g.opt) rec(gi + 1, ci, off, acc, sc, wild);
            for (let len = Math.min(g.max, rest.length); len >= g.min; len--) {
                const piece = rest.slice(0, len), end = len === rest.length;
                // couper un morceau tapé sans espace : seulement entre lettres et chiffres (« AB51CDE »), ou pour un groupe de longueur fixe (« AB1234 » des Pays-Bas)
                if (!end && g.min !== g.max && g.t !== 'C' && /[A-Z]/.test(piece.slice(-1)) === /[A-Z]/.test(rest[len]) && !piece.endsWith('?') && rest[len] !== '?') continue;
                const f = fits(g, piece, sys); if (!f) continue;
                const s2 = sc + 2 + (end ? 1 : 0) + (f.places ? 4 : 0) - (f.shape ? 1 : 0) - (piece.split('?').length - 1) * 0.5 - (f.fuzzy ? 1 : 0);
                const a2 = acc.concat({g, piece, places: f.places || null, shape: !!f.shape});
                if (end) rec(gi + 1, ci + 1, 0, a2, s2, wild); else rec(gi + 1, ci, off + len, a2, s2 - 0.5, wild);
            }
        };
        rec(0, 0, 0, [], 0, false);
        return best;
    }
    /** l'année que donne la lettre d'âge britannique (première immatriculation : la photo n'est pas d'avant) */
    function ageYear(sys, acc) {
        const YL = D().YEAR_LETTERS || {}, ps = acc.filter(a => a.piece);
        if (sys.age === 'suffix') return YL.suffix?.[ps[ps.length - 1]?.piece] || null;
        if (sys.age === 'prefix') return YL.prefix?.[ps[0]?.piece] || null;
        if (sys.age === 'digits') { const d = acc.find(a => a.g.t === 'D')?.piece; if (!d || d.includes('?')) return null; const n = Number(d); return n >= 50 ? 2000 + n - 50 : n >= 1 ? 2000 + n : null; }
        return null;
    }
    /** lire une plaque : [{sys, cc, from, to, places, score, partial, coll, groups}] du plus probable au moins probable ; filtres : {cc, year, color, kind} */
    function readPlate(input, filters = {}) {
        const chunks = chunksOf(input); if (!chunks.some(c => !c.wild)) return {list: [], ovals: []};
        const run = ch => filterSystems(filters).map(sys => { const m = matchSystem(sys, ch); return m ? {sys, m} : null; }).filter(Boolean);
        let hits = run(chunks), implicit = false;
        if (!hits.some(h => h.m.sc >= 6 && !h.sys.us)) { // lu en partie sans le dire : on cherche aussi au milieu des plaques
            const more = run([{wild: true, implicit: true}, ...chunks, {wild: true, implicit: true}]).filter(h => !hits.some(x => x.sys === h.sys));
            if (more.length) { implicit = !hits.length; more.forEach(h => { h.m.implicit = true; }); hits = hits.concat(more); }
        }
        const sep = /-/.test(input) ? '-' : '';
        const list = hits.map(({sys, m}) => {
            let from = sys.from || null, to = sys.to || null;
            const places = m.acc.filter(a => a.places).flatMap(a => a.places.filter(([, f, t]) => (!to || !f || f <= to) && (!from || !t || t >= from)).map(([n, f, t]) => ({n, from: f, to: t, code: a.piece, table: a.g.table})));
            const shape = m.acc.some(a => a.shape);
            if (places.length && places.every(p => p.from)) from = Math.max(from || 0, Math.min(...places.map(p => p.from))) || from;
            if (places.length && places.every(p => p.to)) to = Math.min(to || 9999, Math.max(...places.map(p => p.to)));
            const age = sys.age ? ageYear(sys, m.acc) : null; if (age) from = Math.max(from || 0, age);
            const partial = m.wild || !!m.implicit;
            const score = m.sc - (partial ? 4 : 0) - (sys.us ? 3 : 0) + (sys.sep && sep === sys.sep ? 1 : 0) - (sys.cert === 'supposed' ? 0.5 : 0) - (sys.coll ? 0.3 : 0);
            const coll = !!sys.coll || (!!to && to < NOW - OLD_AFTER) || (!!sys.to && sys.to < NOW - OLD_AFTER);
            return {sys, cc: sys.cc, from, to, age, places, shape, score, partial, coll, groups: m.acc.map(a => a.piece || '?')};
        }).sort((a, b) => b.score - a.score || (a.sys.cc === 'fr' ? -1 : 0) - (b.sys.cc === 'fr' ? -1 : 0)).slice(0, 14);
        const one = chunks.filter(c => !c.wild); let ovals = [];
        if (one.length === 1 && /^[A-Z]{1,3}$/.test(one[0].s) && !filters.kind) ovals = (D().OVALS || []).filter(o => o.code === one[0].s && (!filters.cc || filters.cc === o.cc));
        return {list, ovals, implicit};
    }
    /** les systèmes qui vont avec les filtres : pays, année (« vers »), couleur (fond ou caractères), sorte de véhicule */
    function filterSystems(f = {}) {
        const y = Number(f.year) || 0;
        return (D().SYSTEMS || []).filter(s => (!f.cc || s.cc === f.cc) && (!f.kind || (s.kinds || []).includes(f.kind))
            && (!y || ((!s.from || s.from <= y) && (!s.to || s.to >= y)))
            && (!f.color || s.bg === f.color || s.fg === f.color || (s.alt || []).some(a => a.bg === f.color || a.fg === f.color) || s.rear === f.color));
    }

    /* ═════ 🇺🇸 les dessins (États-Unis, Canada) : fond, caractères, devise, place du nom, image ═════ */
    function matchDesigns(c = {}) {
        const sl = String(c.slogan || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), st = String(c.state || '').toLowerCase().trim(), y = Number(c.year) || 0;
        return (D().DESIGNS || []).map(d => {
            let sc = 0, n = 0;
            const crit = (on, ok, w = 1) => { if (!on) return; n++; sc += ok ? w : -w; };
            crit(c.bg, d.bg === c.bg || d.yearly, 2); crit(c.fg, d.fg === c.fg || d.yearly, 2);
            crit(sl, sl && d.slogan && d.slogan.toLowerCase().replace(/[^a-z0-9]+/g, ' ').includes(sl), 4);
            crit(c.pos, d.pos === c.pos, 1); crit(c.img, (d.img || '') === c.img || (c.img === 'forme' && d.img === 'forme-sep'), 2);
            crit(st, st && d.st.toLowerCase().includes(st), 5); crit(c.cc, d.cc === c.cc, 3);
            crit(y, (!d.from || d.from <= y) && (!d.to || d.to >= y), 2);
            return {d, score: sc, n};
        }).filter(r => r.n && r.score > 0).sort((a, b) => b.score - a.score).slice(0, 10);
    }

    /* ═════ ⚓ les coques, ✈ les avions ═════ */
    function readBoat(input) {
        const ch = chunksOf(input).filter(c => !c.wild).map(c => c.s), out = [];
        if (!ch.length) return out;
        const letters = (ch[0].match(/^[A-Z?]+/) || [''])[0];
        if (letters) (D().BOAT_PORTS || []).forEach(p => { if (qre(letters).test(p.code)) out.push({kind: 'port', p, score: letters.includes('?') ? 1 : 3}); });
        const all = ch.join('');
        if (/^\d{8}$/.test(all)) out.push({kind: 'eni', b: (D().BOATS || []).find(b => b.id === 'eni'), score: 2});
        return out.sort((a, b) => b.score - a.score);
    }
    function readAir(input) {
        const raw = String(input || '').toUpperCase().replace(/[\s.]+/g, '').replace(/С/g, 'C').replace(/Р/g, 'P'); if (!raw) return [];
        const flat = raw.replace(/-/g, '');
        const all = [...(D().AIR || []), ...(D().AIR_OLD || [])];
        const hits = all.filter(a => raw.startsWith(a.p) || flat.startsWith(a.p.replace(/-/g, ''))).sort((a, b) => b.p.length - a.p.length);
        const top = hits.length ? hits[0].p.replace(/-/g, '').length : 0;
        return hits.filter(a => a.p.replace(/-/g, '').length >= top - 1).map(a => {
            const norm = raw.includes('-') ? raw : (a.p.endsWith('-') ? a.p + flat.slice(a.p.replace(/-/g, '').length) : raw);
            const eras = (a.eras || []).filter(e => e.re.test(norm));
            const from = Math.max(a.from || 0, ...eras.map(e => e.from || 0)) || null, to = Math.min(a.to || 9999, ...eras.map(e => e.to || 9999));
            return {a, eras, from, to: to === 9999 ? null : to, norm, score: a.p.length};
        });
    }

    /* ═════ ✏ les dessins (SVG fait ici : couleurs et format, aucun logo) ═════ */
    const col = k => D().COLORS?.[k]?.[1] || '#bdbdbd';
    const svgText = (x, y, s, fill, size, extra = '') => `<text x="${x}" y="${y}" fill="${fill}" font-family="DejaVu Sans Mono, Consolas, monospace" font-weight="700" font-size="${size}" text-anchor="middle" ${extra}>${esc(s)}</text>`;
    function drawPlate(sys, text, o = {}) {
        if (!sys) return '';
        const bg = o.bg || sys.bg, fg = o.fg || sys.fg, txt = String(text || sys.ex || '').toUpperCase();
        const label = T('Dessin : {n}', {n: T(sys.n)});
        if (sys.two) {
            const [a, ...b] = txt.split(/[\s-]+/); return `<svg class="pq-svg is-two" viewBox="0 0 130 84" role="img" aria-label="${esc(label)}"><rect x="1.5" y="1.5" width="127" height="81" rx="4" fill="${col(bg)}" stroke="#111" stroke-width="3"/>${svgText(65, 38, a || '', col(fg), 28)}${svgText(65, 72, b.join(' '), col(fg), 28)}</svg>`;
        }
        if (sys.us) return drawDesign({bg: 'blanc', fg: 'bleu', st: countryName('us'), pos: 'haut', ex: txt});
        const band = sys.band && !(o.year && sys.bandFrom && o.year < sys.bandFrom), right = sys.band === 'eu+dep';
        const W = 260, x0 = band ? 26 : 6, x1 = right ? W - 28 : W - 6;
        const main = right ? txt.replace(/\s+\d{2,3}$/, '') : txt;
        const size = Math.min(34, Math.floor((x1 - x0) / Math.max(6, main.length) * 1.55));
        const ccLetter = {fr: 'F', de: 'D', it: 'I', es: 'E', be: 'B', nl: 'NL', gb: 'UK', ch: 'CH'}[sys.cc] || '';
        return `<svg class="pq-svg" viewBox="0 0 ${W} 60" role="img" aria-label="${esc(label)}"><rect x="1.5" y="1.5" width="${W - 3}" height="57" rx="4" fill="${col(bg)}" stroke="#111" stroke-width="3"/>
            ${band ? `<rect x="3" y="3" width="22" height="54" fill="#1d4aa0"/>${svgText(14, 50, ccLetter, '#ffffff', 11)}` : ''}
            ${right ? `<rect x="${W - 25}" y="3" width="22" height="54" fill="#1d4aa0"/>${svgText(W - 14, 50, o.dep || '', '#ffffff', 11)}` : ''}
            ${sys.flag === 'fr' ? `<rect x="8" y="16" width="8" height="28" fill="#1d4aa0"/><rect x="16" y="16" width="8" height="28" fill="#f4f4ef"/><rect x="24" y="16" width="8" height="28" fill="#c0261f"/>` : ''}
            ${svgText((x0 + x1) / 2 + (sys.flag ? 14 : 0), 42, main, col(fg), size)}</svg>`;
    }
    const SHAPES = {montagne: c => `<path d="M10 70 L45 36 L65 52 L95 24 L130 58 L170 70 Z" fill="${c}" opacity=".22"/>`, soleil: c => `<circle cx="150" cy="30" r="14" fill="${c}" opacity=".25"/>`};
    function drawDesign(d, text) {
        const yearly = d.yearly || !d.bg, bg = yearly ? '#c9c2b0' : col(d.bg), fg = yearly || !d.fg ? '#222' : col(d.fg);
        const top = d.pos === 'haut', sTop = d.sloganPos === 'haut' || (!d.sloganPos && !top);
        const label = T('Dessin : {n}', {n: `${d.st} ${period(d.from, d.to)}`});
        return `<svg class="pq-svg is-us" viewBox="0 0 180 90" role="img" aria-label="${esc(label)}"><rect x="1.5" y="1.5" width="177" height="87" rx="6" fill="${bg}" stroke="#111" stroke-width="3" ${yearly ? 'stroke-dasharray="6 3"' : ''}/>
            ${SHAPES[d.img]?.(fg) || ''}${svgText(90, top ? 20 : 82, String(d.st || '').toUpperCase(), fg, 13)}${d.slogan ? svgText(90, sTop && !top ? 20 : (top && sTop ? 32 : 70), d.slogan, fg, 10, 'font-style="italic"') : ''}
            ${svgText(90, 58, String(text || d.ex || '').toUpperCase(), fg, 30)}</svg>`;
    }

    /* ═════ l'écran ═════ */
    const AIDES = [['🚘 Plaques, coques et avions', [['plaque', '🚘', 'Lire une plaque'], ['coque', '⚓', 'Lire une coque'], ['avion', '✈', 'Lire une immatriculation d’avion']]]];
    const has = k => ['plaque', 'coque', 'avion'].includes(k);
    const TABS = [['plaque', '🚘', SENS('Plaque', 'number-plate')], ['dessin', '🇺🇸', 'Dessin d’un État'], ['coque', '⚓', 'Coque'], ['avion', '✈', 'Avion'], ['tous', '📚', 'Tous les systèmes']];
    const badge = (f, t) => `<span class="ui-badge is-date">${esc(period(f, t))}</span>`;
    const certNote = o => (o?.cert === 'supposed' ? ` <span class="pq-sup" title="${esc(T('À confirmer : la source ne le dit pas assez clairement'))}">⚠️ ${esc(T('à confirmer'))}</span>` : '');

    function open(k, api = null) {
        const tab = {plaque: 'plaque', coque: 'coque', avion: 'avion', dessin: 'dessin', tous: 'tous'}[k] || 'plaque';
        const can = !!api && !api.ro && !kiosk();
        const st = {tab, q: '', f: {cc: '', year: '', color: '', kind: ''}, design: {}, boat: '', air: '', period: false, last: null};
        const ccs = [...new Set((D().SYSTEMS || []).map(s => s.cc))];
        const opt = (v, l, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`;
        const colorOpts = cur => opt('', T('Toutes les couleurs'), cur) + Object.entries(D().COLORS || {}).map(([k2, [n]]) => opt(k2, T(n), cur)).join('');
        const body = `<div class="pq" data-pq>
            <div class="pq-tabs" role="tablist">${TABS.map(([t, i, l]) => `<button type="button" role="tab" class="pq-tab${t === tab ? ' is-on' : ''}" aria-selected="${t === tab}" data-pq-tab="${t}">${i} ${esc(T(l))}</button>`).join('')}</div>
            <p class="pq-safe">🔒 ${esc(T('Ce que tu tapes reste sur cet ordinateur. L’app sert à dater et à situer la photo : elle ne cherche jamais à qui appartenait un véhicule, un bateau ou un avion.'))}</p>
            <div data-pq-pane></div><div data-pq-pack class="pq-pack"></div></div>`;
        ext.openDialog?.({eyebrow: T('🔎 AIDE'), title: T('🚘 Plaques d’immatriculation du monde'), submitLabel: T('Fermer'), wide: true, body, onSubmit: () => true, onOpen: dg => {
            const pane = dg.querySelector('[data-pq-pane]');
            dg.classList.add('pq-dlg');
            const packLine = () => {
                const box = dg.querySelector('[data-pq-pack]'); if (!box) return;
                const gp = ext.grandsPacks;
                box.innerHTML = pack.installed
                    ? `📦 ${esc(T('Pack des plaques installé : {n} codes de lieu (Wikidata, CC0) et des photos de Commons.', {n: Number(pack.n).toLocaleString('fr-FR')}))} <button type="button" class="link-button" data-pq-gal>🖼 ${esc(T('Voir les photos de plaques'))}</button>`
                    : `${esc(T('Les codes des districts, provinces et cantons du monde (Allemagne, Italie, Espagne, Suisse…) et des photos de plaques sont dans un pack à installer une fois.'))} ${kiosk() ? `<small class="muted">${esc(T('En consultation, rien ne s’installe.'))}</small>` : (gp?.offerHtml?.(['tv-plates']) || '')}`;
            };
            const draw = () => {
                dg.querySelectorAll('[data-pq-tab]').forEach(b => { const on = b.dataset.pqTab === st.tab; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on)); });
                pane.innerHTML = ({plaque: plateHtml, dessin: designHtml, coque: boatHtml, avion: airHtml, tous: allHtml})[st.tab]();
                const inp = pane.querySelector('input[type="search"], input[type="text"]'); if (inp && !inp.dataset.pqNofocus) { inp.focus(); inp.setSelectionRange?.(inp.value.length, inp.value.length); }
            };
            const filtersHtml = () => `<div class="pq-filters">
                <label>${esc(T('Pays'))}<select data-pq-f="cc">${opt('', T('Tous les pays'), st.f.cc)}${ccs.map(c => opt(c, countryName(c), st.f.cc)).join('')}</select></label>
                <label>${esc(T('Vers l’année'))}<input type="number" min="1890" max="${NOW}" step="1" inputmode="numeric" data-pq-f="year" value="${esc(st.f.year)}" data-pq-nofocus="1"></label>
                <label>${esc(T('Couleur'))}<select data-pq-f="color">${colorOpts(st.f.color)}</select></label>
                <label>${esc(T('Sorte de véhicule'))}<select data-pq-f="kind">${opt('', T('Toutes'), st.f.kind)}${Object.entries(D().KINDS || {}).map(([k2, n]) => opt(k2, T(n), st.f.kind)).join('')}</select></label></div>`;
            function plateHtml() {
                const r = st.q ? readPlate(st.q, st.f) : null; st.last = r;
                return `<label class="pq-q">${esc(T('Ce que je lis sur la plaque (un « ? » pour un caractère illisible, un « ? » seul pour un morceau caché)'))}
                    <input type="search" data-pq-q value="${esc(st.q)}" placeholder="${esc(T('ex. : 75 · ? 1234 AB · AB-123-CD · M AB 1234'))}" autocomplete="off" spellcheck="false"></label>
                    ${filtersHtml()}<div data-pq-out aria-live="polite">${r ? resultsHtml(r) : `<p class="ui-hint">${esc(T('Tape ce que tu vois, même un seul morceau : l’app cherche dans tous les systèmes connus.'))}</p>${specialHtml()}`}</div>`;
            }
            function specialHtml() {
                return `<h4 class="pq-h">${esc(T('D’autres choses à regarder sur un véhicule'))}</h4><ul class="pq-list">${(D().SPECIAL || []).map(s => `<li><b>${esc(T(s.n))}</b> <small class="muted">${esc(T(D().KINDS?.[s.k] || ''))}</small>${certNote(s)}<br><small>${esc(T(s.t))}</small> ${link(s.w, T('Source'))}</li>`).join('')}</ul>`;
            }
            function resultsHtml(r) {
                if (!r.list.length && !r.ovals.length) return `<p class="empty-line">${esc(T('Aucun système connu ne colle. Essaie avec moins de caractères, ou un « ? » à la place de ce qui est douteux.'))}</p>`;
                const ov = r.ovals.map((o, i) => `<li class="pq-res"><span class="pq-oval">${esc(o.code)}</span><div><b>${esc(T('Ovale du pays : {p}', {p: countryName(o.cc)}))}</b> ${badge(o.from, o.to)}<br><small>${esc(T('La voiture vient de ce pays ; la photo peut avoir été prise ailleurs.'))}</small> ${link(o.w, T('Source'))}
                    ${can ? `<br><button type="button" class="button small secondary" data-pq-oval="${i}">＋ ${esc(T('Indice'))}</button>` : ''}</div></li>`).join('');
                return `${r.implicit ? `<p class="ui-hint">${esc(T('Lu en partie : l’app a cherché ce morceau au milieu des plaques.'))}</p>` : ''}<ul class="pq-results">${ov}${r.list.map((x, i) => resHtml(x, i)).join('')}</ul>`;
            }
            function resHtml(x, i) {
                const s = x.sys, kinds = (s.kinds || []).map(k2 => T(D().KINDS?.[k2] || k2)).join(', ');
                const dep = x.places.find(p => p.table === 'fr-dep')?.code || '';
                const pl = x.places.length ? `<br>📍 ${x.places.slice(0, 6).map(p => `<b>${esc(p.code)}</b> ${esc(T(p.n))}${p.from || p.to ? ` <small class="muted">(${esc(period(p.from, p.to))})</small>` : ''}`).join(' · ')}` : x.shape ? `<br><small class="muted">📍 ${esc(T('Code de lieu pas vérifié : installe le pack des plaques pour le savoir.'))}</small>` : '';
                const alt = (s.alt || []).map(a => `${esc(T(D().COLORS?.[a.fg]?.[0] || ''))} ${esc(T('sur'))} ${esc(T(D().COLORS?.[a.bg]?.[0] || ''))} — ${esc(T(a.t))}${a.from ? ` (${esc(T('depuis {a}', {a: Y(a.from)}))})` : ''}${a.to ? ` (${esc(T('jusqu’en {b}', {b: Y(a.to)}))})` : ''}`).join(' ; ');
                const year = Number(st.f.year) || x.from || null;
                return `<li class="pq-res${x.partial ? ' is-partial' : ''}"><span class="pq-draw">${drawPlate(s, x.groups.join(s.sep || ' ').replace(/\?/g, '·'), {dep, year})}</span><div>
                    <b>${esc(countryName(x.cc))} — ${esc(T(s.n))}</b> ${badge(x.from, x.to)}${certNote(s)}${x.partial ? ` <span class="ui-badge">${esc(T('lu en partie'))}</span>` : ''}
                    <br><small>${esc(T('{fg} sur fond {bg}', {fg: T(D().COLORS?.[s.fg]?.[0] || ''), bg: T(D().COLORS?.[s.bg]?.[0] || '')}))}${alt ? ` ; ${alt}` : ''} · ${esc(kinds)}</small>${pl}
                    ${x.age ? `<br><small>📅 ${esc(T('Première immatriculation de cette voiture : {y} (la photo n’est pas d’avant).', {y: Y(x.age)}))}</small>` : ''}
                    ${s.t ? `<br><small>${esc(T(s.t))}</small>` : ''} ${link(s.w, T('Source'))}
                    ${x.coll ? collHtml(x, i) : ''}
                    ${can ? `<br><button type="button" class="button small secondary" data-pq-add="${i}">＋ ${esc(T('Indice'))}</button>` : ''}</div></li>`;
            }
            function collHtml(x, i) {
                const c = (D().COLLECTION || []).find(r => r.cc === x.cc), cl = D().COLLECTION_CLUES || {recent: [], old: []};
                return `<div class="pq-coll" role="note"><b>⚠️ ${esc(T('Peut être une voiture de collection photographiée récemment'))}</b>
                    <br><small>${esc(T('Une plaque ancienne ne date pas toujours la photo : des voitures anciennes roulent encore avec leurs plaques d’origine (ou des plaques de collection).'))}</small>
                    ${c ? `<br><small><b>${esc(T(c.n))}</b> — ${esc(T(c.t))}${certNote(c)} ${link(c.w, T('Source'))}</small>` : ''}
                    <details class="pq-clues"><summary>${esc(T('Des indices pour décider'))}</summary><div class="pq-cols"><div><b>${esc(T('Photo récente si…'))}</b><ul>${cl.recent.map(t => `<li>${esc(T(t))}</li>`).join('')}</ul></div>
                        <div><b>${esc(T('Photo de l’époque si…'))}</b><ul>${cl.old.map(t => `<li>${esc(T(t))}</li>`).join('')}</ul></div></div></details>
                    <label class="pq-period"><input type="checkbox" data-pq-period="${i}" ${st.period ? 'checked' : ''}> ${esc(T('J’ai vérifié : la photo est de l’époque de la plaque (ajouter aussi « pas après »)'))}</label></div>`;
            }
            function designHtml() {
                const c = st.design, colorSel = (k2, l) => `<label>${esc(T(l))}<select data-pq-d="${k2}">${opt('', T('Je ne sais pas'), c[k2] || '')}${Object.entries(D().COLORS || {}).map(([v, [n]]) => opt(v, T(n), c[k2] || '')).join('')}</select></label>`;
                const res = matchDesigns(c);
                return `<p class="ui-hint">${esc(T('Aux États-Unis et au Canada, chaque État ou province a ses dessins. Dis ce que tu vois : l’app propose l’État et l’époque.'))}</p>
                    <div class="pq-filters">${colorSel('bg', 'Couleur du fond')}${colorSel('fg', 'Couleur des caractères')}
                    <label>${esc(T('Devise (même un mot)'))}<input type="text" data-pq-d="slogan" value="${esc(c.slogan || '')}" placeholder="${esc(T('ex. : Live Free, Potatoes'))}" autocomplete="off"></label>
                    <label>${esc(T('Nom de l’État écrit'))}<select data-pq-d="pos">${opt('', T('Je ne sais pas'), c.pos || '')}${opt('haut', T('en haut'), c.pos || '')}${opt('bas', T('en bas'), c.pos || '')}</select></label>
                    <label>${esc(T('Image'))}<select data-pq-d="img">${opt('', T('Je ne sais pas'), c.img || '')}${opt('montagne', T('Montagnes'), c.img || '')}${opt('homard', T('Un homard'), c.img || '')}${opt('oiseau', T('Un oiseau'), c.img || '')}${opt('statue', T('Une statue'), c.img || '')}${opt('portrait', T('Un portrait'), c.img || '')}${opt('forme', T('La forme de l’État'), c.img || '')}</select></label>
                    <label>${esc(T('Nom lu (même en partie)'))}<input type="text" data-pq-d="state" value="${esc(c.state || '')}" autocomplete="off" data-pq-nofocus="1"></label></div>
                    <div data-pq-out aria-live="polite">${res.length ? `<ul class="pq-results">${res.map((r, i) => `<li class="pq-res"><span class="pq-draw">${drawDesign(r.d)}</span><div><b>${esc(r.d.st)}</b> ${badge(r.d.from, r.d.to)}${certNote(r.d)}
                        ${r.d.slogan ? `<br><small>« ${esc(r.d.slogan)} »</small>` : ''}${r.d.yearly ? `<br><small>${esc(T('Une couleur différente chaque année : regarde l’année écrite sur la plaque.'))}</small>` : ''}${r.d.t ? `<br><small>${esc(T(r.d.t))}</small>` : ''} ${link(r.d.w, T('Source'))}
                        ${r.d.to && r.d.to < NOW - OLD_AFTER ? `<br><small class="pq-warn">⚠️ ${esc(T('Peut être une voiture de collection photographiée récemment'))}</small>` : ''}
                        ${can ? `<br><button type="button" class="button small secondary" data-pq-dadd="${i}">＋ ${esc(T('Indice'))}</button>` : ''}</div></li>`).join('')}</ul>` : `<p class="ui-hint">${esc(T('Choisis au moins une chose que tu vois.'))}</p>`}</div>`;
            }
            function boatHtml() {
                const r = st.boat ? readBoat(st.boat) : [];
                return `<label class="pq-q">${esc(T('Les lettres et le numéro peints sur la coque'))}<input type="search" data-pq-boat value="${esc(st.boat)}" placeholder="${esc(T('ex. : CC 123456 · GV · LR A12345'))}" autocomplete="off" spellcheck="false"></label>
                    <div data-pq-out aria-live="polite">${st.boat ? (r.length ? `<ul class="pq-results">${r.map((x, i) => x.kind === 'port'
                        ? `<li class="pq-res"><span class="pq-hull">${esc(x.p.code)}</span><div><b>⚓ ${esc(x.p.n)}</b> — ${esc(countryName(x.p.cc))}${certNote(x.p)}<br><small>${esc(T('Port d’attache du bateau : souvent le lieu de la photo, ou pas loin.'))}</small> ${link(x.p.w, T('Source'))}${can ? `<br><button type="button" class="button small secondary" data-pq-badd="${i}">＋ ${esc(T('Indice'))}</button>` : ''}</div></li>`
                        : `<li class="pq-res"><span class="pq-hull">ENI</span><div><b>${esc(T(x.b.n))}</b><br><small>${esc(T(x.b.t))}</small> ${link(x.b.w, T('Source'))}</div></li>`).join('')}</ul>`
                        : `<p class="empty-line">${esc(T('Ces lettres ne sont pas dans la liste des ports connus.'))}</p>`) : ''}</div>
                    <h4 class="pq-h">${esc(T('Ce qu’on lit sur un bateau'))}</h4><ul class="pq-list">${(D().BOATS || []).map(b => `<li><b>${esc(T(b.n))}</b>${b.ex ? ` <code>${esc(b.ex)}</code>` : ''}<br><small>${esc(T(b.t))}</small> ${link(b.w, T('Source'))}</li>`).join('')}</ul>`;
            }
            function airHtml() {
                const r = st.air ? readAir(st.air) : [];
                return `<label class="pq-q">${esc(T('Les lettres peintes sur l’avion, le ballon ou le dirigeable'))}<input type="search" data-pq-air value="${esc(st.air)}" placeholder="${esc(T('ex. : F-BHAB · G-EBxx · NC1234'))}" autocomplete="off" spellcheck="false"></label>
                    <div data-pq-out aria-live="polite">${st.air ? (r.length ? `<ul class="pq-results">${r.map((x, i) => `<li class="pq-res"><span class="pq-hull">${esc(x.a.p)}</span><div><b>✈ ${esc(countryName(x.a.cc))}</b> ${badge(x.from, x.to)}${certNote(x.a)}
                        ${x.eras.map(e => `<br><small>📅 ${esc(T(e.n))}${certNote(e)}</small>`).join('')}${x.a.t ? `<br><small>${esc(T(x.a.t))}</small>` : ''} ${link(x.a.w, T('Source'))}
                        ${can ? `<br><button type="button" class="button small secondary" data-pq-aadd="${i}">＋ ${esc(T('Indice'))}</button>` : ''}</div></li>`).join('')}</ul>` : `<p class="empty-line">${esc(T('Ce début ne correspond à aucun préfixe connu.'))}</p>`) : ''}</div>
                    <h4 class="pq-h">${esc(T('Les marques des avions militaires'))}</h4><ul class="pq-list">${(D().AIR_MIL || []).map(m => `<li><b>${esc(T(m.n))}</b>${m.cc ? ` — ${esc(countryName(m.cc))}` : ''}${certNote(m)}<br><small>${esc(T(m.t))}</small> ${link(m.w, T('Source'))}</li>`).join('')}</ul>`;
            }
            function allHtml() {
                const list = filterSystems(st.f);
                return `${filtersHtml()}<p class="ui-hint">${esc(T('{n} systèmes de plaques, du plus ancien au plus récent.', {n: list.length}))}</p><ul class="pq-results" data-pq-out>${list.slice().sort((a, b) => (a.cc > b.cc ? 1 : a.cc < b.cc ? -1 : (a.from || 0) - (b.from || 0))).map(s => `<li class="pq-res"><span class="pq-draw">${drawPlate(s, s.ex)}</span><div><b>${esc(countryName(s.cc))} — ${esc(T(s.n))}</b> ${badge(s.from, s.to)}${certNote(s)}
                    <br><small>${esc((s.kinds || []).map(k2 => T(D().KINDS?.[k2] || k2)).join(', '))}</small>${s.t ? `<br><small>${esc(T(s.t))}</small>` : ''} ${link(s.w, T('Source'))}</div></li>`).join('')}</ul>`;
            }
            const refreshOut = () => { const out = pane.querySelector('[data-pq-out]'); if (!out) return draw(); const tmp = document.createElement('div'); tmp.innerHTML = ({plaque: plateHtml, dessin: designHtml, coque: boatHtml, avion: airHtml, tous: allHtml})[st.tab](); const o2 = tmp.querySelector('[data-pq-out]'); if (o2) out.replaceWith(o2); else draw(); };
            const addClue = c => { if (!can) return; dg.close(); api.editClue({...c, images: {[api.img?.id]: 'yes'}}); };
            dg.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-pq] input')) e.preventDefault(); }); // Entrée ne ferme pas la fenêtre
            dg.addEventListener('input', e => {
                const t = e.target;
                if (t.matches('[data-pq-q]')) { st.q = t.value; refreshOut(); }
                else if (t.matches('[data-pq-boat]')) { st.boat = t.value; refreshOut(); }
                else if (t.matches('[data-pq-air]')) { st.air = t.value; refreshOut(); }
                else if (t.matches('input[data-pq-f]')) { st.f[t.dataset.pqF] = t.value; refreshOut(); }
                else if (t.matches('input[data-pq-d]')) { st.design[t.dataset.pqD] = t.value; refreshOut(); }
            });
            dg.addEventListener('change', e => {
                const t = e.target;
                if (t.matches('select[data-pq-f]')) { st.f[t.dataset.pqF] = t.value; refreshOut(); }
                else if (t.matches('select[data-pq-d]')) { st.design[t.dataset.pqD] = t.value; refreshOut(); }
                else if (t.matches('[data-pq-period]')) { st.period = t.checked; dg.querySelectorAll('[data-pq-period]').forEach(x => { x.checked = st.period; }); }
            });
            dg.addEventListener('click', e => {
                const t = e.target;
                const tb = t.closest('[data-pq-tab]'); if (tb) { st.tab = tb.dataset.pqTab; draw(); return; }
                if (t.closest('[data-pq-gal]')) { dg.close(); G()?.open?.('plates', api); return; }
                const a = t.closest('[data-pq-add]'); if (a && st.last) {
                    const x = st.last.list[Number(a.dataset.pqAdd)]; if (!x) return; const s = x.sys;
                    const keepTo = !x.coll || st.period;
                    addClue({kind: 'texte', text: T('Plaque « {p} » : {s}', {p: st.q.trim(), s: `${countryName(x.cc)}, ${T(s.n)}`}).slice(0, 590), certainty: x.partial || s.cert === 'supposed' ? 'supposed' : 'probable',
                        date_from: x.from || null, date_to: keepTo ? (x.to || null) : null, url: s.w,
                        why: [x.places.length ? T('Lieu : {l}', {l: x.places.slice(0, 3).map(p => T(p.n)).join(', ')}) : '', x.coll && !st.period ? T('Plaque ancienne : seulement « pas avant » (peut-être une voiture de collection)') : '', T('Lu sur la plaque (rien n’a été cherché en ligne)')].filter(Boolean).join(' · ')});
                    return;
                }
                const o = t.closest('[data-pq-oval]'); if (o && st.last) { const v = st.last.ovals[Number(o.dataset.pqOval)]; addClue({kind: 'objet', text: T('Ovale du pays : {p}', {p: `${v.code} (${countryName(v.cc)})`}), certainty: 'probable', date_from: v.from, date_to: v.to, url: v.w, why: T('La voiture vient de ce pays ; la photo peut avoir été prise ailleurs.')}); return; }
                const d = t.closest('[data-pq-dadd]'); if (d) { const r = matchDesigns(st.design)[Number(d.dataset.pqDadd)]; if (!r) return; const old = r.d.to && r.d.to < NOW - OLD_AFTER;
                    addClue({kind: 'texte', text: T('Plaque de {s} ({p})', {s: r.d.st, p: period(r.d.from, r.d.to)}), certainty: 'supposed', date_from: r.d.from || null, date_to: old && !st.period ? null : (r.d.to || null), url: r.d.w, why: T('Reconnue à son dessin : couleurs, devise, place du nom')}); return; }
                const b = t.closest('[data-pq-badd]'); if (b) { const x = readBoat(st.boat)[Number(b.dataset.pqBadd)]; if (!x?.p) return;
                    addClue({kind: 'lieu', text: T('Bateau du port de {p}', {p: `${x.p.n} (${x.p.code})`}), certainty: 'supposed', url: x.p.w, why: T('Lettres du port d’attache peintes sur la coque')}); return; }
                const ai = t.closest('[data-pq-aadd]'); if (ai) { const x = readAir(st.air)[Number(ai.dataset.pqAadd)]; if (!x) return;
                    addClue({kind: 'objet', text: T('Avion immatriculé « {r} » : {p}', {r: st.air.trim(), p: countryName(x.a.cc)}).slice(0, 590), certainty: x.a.cert === 'supposed' ? 'supposed' : 'probable', date_from: x.from || null, date_to: x.to || null, url: x.a.w, why: T('Préfixe de nationalité peint sur l’avion')}); }
            });
            draw(); packLine();
            packCodes().then(() => { if (!dg.isConnected) return; packLine(); if (st.q) refreshOut(); });
            window.LCNDA_PERF.tantQue(dg, window, 'lcnda:installs-changed', () => { packCodes(true).then(() => { if (dg.isConnected) { packLine(); refreshOut(); } }); });
        }});
    }

    ext.enquetePhotoPlaques = {open, has, AIDES, readPlate, readBoat, readAir, matchDesigns, drawPlate, drawDesign, parseShape, filterSystems, packCodes, countryName, _pack: () => pack};
})();
