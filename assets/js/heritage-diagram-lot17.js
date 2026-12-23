/* LCNDA — 📊 Diagrammes du lot 17 (ajoutés au catalogue de heritage-diagrams-render.js) :
 *  ⏩ barrace      — Course de barres animée : un classement qui se refait année après année (le curseur ▶ de ⚙️ Personnaliser) ;
 *  🫧 bubblemove   — Bulles qui bougent dans le temps : deux chiffres et une taille, chaque bulle glisse d'une année à l'autre ;
 *  ▦ lifeweeks    — Ma vie en semaines (ou en mois, en années) : une case par semaine, les moments de la vie en couleur ;
 *  🏞 liferiver    — Rivière de vie : une bande qui s'élargit avec le foyer (mariage, enfants) et se resserre aux départs ;
 *  🚆 marey        — Graphique de Marey : les trains en lignes obliques, distance (les gares) × heure ; les gares d'une ligne
 *                    téléchargée (🚇 heritage-metros.js) ou le tableau ;
 *  🌳 decotree     — Arbre généalogique décoratif, feuilles et fleurs, en affiche ;
 *  ◎ cousinring   — Cercle des cousins : frères et sœurs, cousins germains, issus de germains… en anneaux, côté père, côté mère ;
 *  ▤ kincanon     — Tableau des parentés : le tableau classique (cousin germain, issu de germain, oncle à la mode de Bretagne…) ;
 *  ⏸ twotier      — Frise à deux étages : la famille en haut, le climat ou le prix du blé en bas, sur les mêmes années ;
 *  🌿 namedendro   — Dendrogramme des noms qui se ressemblent (graphies proches, sons proches) ;
 *  🗓 daymonth     — Matrice jour × mois des naissances (31 × 12 cases).
 * Chaque sorte : {icon, label, group, help, render(spec, W, fs) → {h, svg, legend, desc}, grids, options, sample, app, time?}.
 * « Partir des données » (kind.app) : la base (anim_people, ext.diagramManquants.loadBase) avec la règle des exports : une fiche
 * confidentielle n'est jamais prise, un vivant n'est jamais nommé (« Personne vivante », api diagram_lot17&what=hidden).
 * Les données de l'app : climat (assets/data/tq-climat.json), prix du blé (assets/data/prix-europe.json), gares (packs 🚇) —
 * tout est lu sur l'ordinateur, rien ne part sur Internet.
 * Les outils communs sont partagés avec heritage-diagram-lot17b.js : ext.diagramLot17.H. Essai : tests/test-diagrammes-lot17.js.
 */
(() => {
    'use strict';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender; if (!R?.KINDS) return;
    const K = R.KINDS, A = () => window.LCNDA_APP;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const num = v => { if (v === null || v === undefined || v === '' || typeof v === 'object') return NaN; const n = typeof v === 'number' ? v : Number(String(v).replace(/[\s  %]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
    const n0 = (v, d = 0) => (Number.isFinite(num(v)) ? num(v) : d);
    const color = (c, d) => R.color(c, d);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const r1 = v => Math.round((Number.isFinite(v) ? v : 0) * 10) / 10;
    const r2 = v => Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
    const NF = [0, 1, 2].map(d => new Intl.NumberFormat('fr-FR', {maximumFractionDigits: d}));
    const fmt = (n, d = 1) => NF[clamp(d, 0, 2)].format(Number(n) || 0);
    const fmtV = v => fmt(v, Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2);
    /** l'écriture d'une colonne ou d'un axe : des années (toutes entières, de 1000 à 2100) s'écrivent sans espace (« 1838 », pas « 1 838 ») ; le reste, comme fmtV */
    const axFmt = vals => { const v = (vals || []).filter(Number.isFinite); return v.length && v.every(x => Number.isInteger(x) && x >= 1000 && x <= 2100) ? x => fmt(x, 1).replace(/[\s\u00a0\u202f]/g, '') : fmtV; };
    const textW = (s, fs) => [...String(s ?? '')].reduce((w, ch) => w + (/[ilI.,:;'!|]/.test(ch) ? .28 : /[mwMW@]/.test(ch) ? .85 : /[A-Z]/.test(ch) ? .66 : /\s/.test(ch) ? .3 : /[\u{1F000}-\u{1FFFF}☀-➿]/u.test(ch) ? 1.1 : .55), 0) * fs;
    const cut = (s, max, fs) => { s = String(s ?? ''); const n = Math.max(2, Math.ceil(max / fs / .27) + 2); if (s.length > n) s = s.slice(0, n); if (textW(s, fs) <= max) return s; while (s.length > 1 && textW(s + '…', fs) > max) s = s.slice(0, -1); return s.length > 1 ? s + '…' : ''; }; // d'abord la longueur : un texte de 2 000 signes collé dans une case se redessine aussi vite
    const T = (x, y, s, {size = 12, anchor = 'middle', weight = 400, fill = '#1d1d1f', op = 0, italic = false, rotate = 0, extra = ''} = {}) =>
        `<text x="${r2(x)}" y="${r2(y)}" font-size="${r2(size)}" text-anchor="${anchor}" dominant-baseline="middle" font-weight="${weight}" fill="${esc(fill)}"${op ? ` fill-opacity="${op}"` : ''}${italic ? ' font-style="italic"' : ''}${rotate ? ` transform="rotate(${r2(rotate)} ${r2(x)} ${r2(y)})"` : ''}${extra}>${esc(s)}</text>`;
    const tip = s => `<title>${esc(s)}</title>`;
    const rowsOf = (spec, key = 'rows', max = 5000) => (Array.isArray(spec?.[key]) ? spec[key] : []).filter(r => r && typeof r === 'object' && !Array.isArray(r)).slice(0, max);
    const str = (v, n = 160) => (v !== null && typeof v === 'object' ? '' : String(v ?? '')).replace(/\s+/g, ' ').trim().slice(0, n);
    const C = (k, label, type = 'text', extra = {}) => ({k, label, type, ...extra});
    const empty = (W, fs, msg) => { msg = i18n(msg); return {h: 60, svg: T(W / 2, 30, msg, {size: fs, fill: '#888888'}), legend: [], desc: msg}; };
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
    const foldMap = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’'`]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim(); // la clé des lieux des cartes (heritage-diagram-cartes.js)
    const rgb = c => { const m = String(c).match(/^#([0-9a-f]{6}|[0-9a-f]{3})$/i); if (!m) return null; let h = m[1]; if (h.length === 3) h = h.replace(/./g, x => x + x); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
    const contrast = c => { const a = rgb(c); if (!a) return '#1d1d1f'; return (a[0] * 299 + a[1] * 587 + a[2] * 114) / 1000 > 140 ? '#1d1d1f' : '#ffffff'; };
    const mix = (c, d, t) => { const a = rgb(c), b = rgb(d); if (!a || !b) return c; return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * clamp(t, 0, 1)).toString(16).padStart(2, '0')).join(''); };
    const pal = spec => { const own = Array.isArray(spec.o?.colors) ? spec.o.colors.map(c => color(c, '')).filter(Boolean) : []; return own.length ? own : R.PALETTES?.[spec.o?.palette] || R.PALETTES?.vive || ['#4e79a7', '#f28e2b', '#e15759', '#76b7b2', '#59a14f', '#edc948']; };
    const pick = (spec, i, c) => { const p = pal(spec); return color(c, color(p[((i % p.length) + p.length) % p.length], '#4e79a7')); };
    const hashN = s => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); };
    const rnd = seed => { let s = (hashN(seed) % 2147483646) + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };
    const yearOf = v => { if (typeof v === 'number') return Number.isFinite(v) ? v : null; const y = R.when(v, false); return y === null || !Number.isFinite(y) || y < -3000 || y > 3000 ? null : y; };
    const clone = x => JSON.parse(JSON.stringify(x ?? null));
    const NOWY = new Date().getFullYear();
    const INK = '#1d1d1f', MUTED = '#5f6670', LINE = '#c8cdd3';
    let seq = 0;
    const uid = p => p + (++seq).toString(36);
    /** des graduations rondes */
    const ticks = (lo, hi, n = 5) => R.ticks(lo, hi, n);
    /** les graduations des années sur un axe x (au plus n) */
    function yearAxis(a, b, x, y, fs, n = 8) {
        const tk = ticks(a, b, n); let s = `<line x1="${r1(x(a))}" y1="${r1(y)}" x2="${r1(x(b))}" y2="${r1(y)}" stroke="${INK}" stroke-width="1"/>`;
        tk.ticks.filter(v => v >= a - 1e-9 && v <= b + 1e-9).forEach(v => { s += `<line x1="${r1(x(v))}" y1="${r1(y)}" x2="${r1(x(v))}" y2="${r1(y + fs * .35)}" stroke="${INK}"/>` + T(x(v), y + fs * .95, fmt(v, 0).replace(/\s/g, ''), {size: fs * .78, fill: MUTED}); });
        return s;
    }
    /** une ligne du texte en lignes d'au plus maxW (au plus n lignes) */
    function wrap(s, maxW, f, n = 3) {
        const out = []; let cur = '';
        String(s ?? '').split(/\s+/).filter(Boolean).forEach(w => { const t = cur ? cur + ' ' + w : w; if (cur && textW(t, f) > maxW) { out.push(cur); cur = w; } else cur = t; }); if (cur) out.push(cur);
        const lines = out.slice(0, n).map(l => cut(l, maxW, f)); if (out.length > n) lines[n - 1] = cut(lines[n - 1] + '…', maxW, f);
        return lines.length ? lines : [''];
    }
    /** un texte sur plusieurs lignes centré en (x, y) */
    const lines = (x, y, list, f, opts = {}) => list.map((l, i) => T(x, y + (i - (list.length - 1) / 2) * f * 1.15, l, {size: f, ...opts})).join('');
    const legendOf = list => list.filter(([l]) => l).map(([label, c]) => ({label, color: c}));

    /* ═════════ La base : anim_people, avec la règle des exports (vivants et fiches confidentielles) ═════════ */
    let hidP = null;
    const hiddenIds = () => (hidP ||= (A()?.api ? A().api('diagram_lot17', {what: 'hidden', share: '1'}).then(r => ({living: new Set((r?.living || []).map(Number)), priv: new Set((r?.private || []).map(Number))})).catch(() => null) : Promise.resolve(null)));
    /** la base : people (sans les fiches confidentielles), byId, places, events, couples, isLiving(p), nameOf(p), root */
    async function base() {
        const M = ext.diagramManquants; if (!M?.loadBase) throw new Error(i18n('La base n’est pas chargée.'));
        const D0 = await M.loadBase(), h = await hiddenIds(), lim = NOWY - 100;
        const priv = p => !!h && h.priv.has(p.id);
        const isLiving = p => (h ? h.living.has(p.id) : !Number.isFinite(p.dy) && !(Number.isFinite(p.by) && p.by < lim));
        const people = (D0.people || []).filter(p => !priv(p)), byId = new Map(people.map(p => [p.id, p]));
        const kids = new Map(); people.forEach(p => [p.fa, p.mo].forEach(par => { if (par && byId.has(par)) { if (!kids.has(par)) kids.set(par, []); kids.get(par).push(p.id); } }));
        const nameOf = p => (!p ? '' : isLiving(p) ? i18n('Personne vivante') : [p.f, String(p.l || '').toUpperCase()].filter(Boolean).join(' ') || i18n('Sans nom'));
        const placeName = id => (id && D0.places?.[id] ? String(D0.places[id][0] || '') : '');
        const ll = id => { const p = id && D0.places?.[id]; return p && Number.isFinite(p[1]) && Number.isFinite(p[2]) ? [p[1], p[2]] : null; };
        const startId = Number(A()?.state?.bootstrap?.startPersonId) || Number(D0.root) || 0;
        const events = (D0.events || []).filter(e => byId.has(e[0]));
        const couples = (D0.couples || []).filter(c => byId.has(c[0]) && byId.has(c[1]));
        return {...D0, people, byId, kids, isLiving, nameOf, placeName, ll, startId, events, couples};
    }
    /** les actes, ou les mariages, d'une seule personne : rangés une fois par base (chercher chaque ancêtre dans tous les actes d'une base de 50 000 fiches figeait la fenêtre) */
    const ownMem = new WeakMap(), ownOf = (list, id, who) => { if (!Array.isArray(list)) return []; let m = ownMem.get(list); if (!m) { ownMem.set(list, m = new Map()); list.forEach(x => new Set(who(x)).forEach(i => { const l = m.get(i); if (l) l.push(x); else m.set(i, [x]); })); } return m.get(id) || []; };
    const eventsOf = (D, id) => ownOf(D.events, id, e => [e[0]]), couplesOf = (D, id) => ownOf(D.couples, id, c => [c[0], c[1]]);
    /** la personne de départ (de la base) ; sinon une erreur claire */
    const rootOf = D => { const p = D.byId.get(D.startId); if (!p) throw new Error(i18n('Choisis d’abord une personne de départ (dans l’arbre).')); return p; };
    /** les ancêtres par numéro Sosa (gens générations, la personne = 1) */
    function sosaOf(D, root, gens) { const out = new Map([[1, root]]), max = 2 ** gens - 1; for (let s = 1; s <= max >> 1; s++) { const p = out.get(s); if (!p) continue; const fa = D.byId.get(p.fa), mo = D.byId.get(p.mo); if (fa) out.set(2 * s, fa); if (mo) out.set(2 * s + 1, mo); } return out; }
    /** la distance en km */
    const km = (a, b) => { const r = Math.PI / 180, x = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(Math.min(1, x))); };
    /** « Partir des données » : des points de départ de la base (et l'exemple) ; list = [[clé, nom, async (spec) → spec]] */
    function appOf(k, list) {
        return {title: '🌳 Des données de mon arbre', hint: 'Remplace le tableau par ce qui est pris dans ta base (tu peux ensuite tout modifier). Une fiche confidentielle n’est jamais prise, un vivant n’est jamais nommé.', done: 'Données prises dans ton arbre : tout reste modifiable.',
            get sources() { return [...list.map(([key, label]) => [key, i18n(label)]), ['ex', i18n('📋 Reprendre l’exemple')]]; },
            fill: async (spec, key) => {
                const kind = K[k]; if (key === 'ex') { const s = kind.sample(); return {...s, kind: k, o: {...(spec.o?.palette ? {palette: spec.o.palette} : {}), ...s.o}}; }
                const it = list.find(x => x[0] === key); if (!it) throw new Error(i18n('Choix inconnu.'));
                const out = await it[2](clone(spec) || {}, key); return {...out, kind: k};
            }};
    }
    /** le curseur ▶ des années : sur la colonne yk de la grille key */
    const timeBy = (key, yk) => ({
        range: spec => { const ys = rowsOf(spec, key).map(r => yearOf(r[yk])).filter(v => v !== null); return ys.length ? [Math.floor(Math.min(...ys)), Math.ceil(Math.max(...ys))] : [NaN, NaN]; },
        at: (spec, y) => { spec.o = {...(spec.o || {}), __year: y}; return spec; },
    });
    /** l'année montrée : celle du curseur ▶, sinon « Année montrée », sinon la dernière */
    const shownYear = (o, a, b) => (Number.isFinite(o.__year) ? clamp(o.__year, a, b) : String(o.at ?? '').trim() !== '' && Number.isFinite(num(o.at)) ? clamp(num(o.at), a, b) : b);
    /** une valeur entre deux années connues (en ligne droite), avant la première : before ; après la dernière : la dernière */
    const interp = (pts, y, before = 0) => { if (!pts.length) return NaN; if (y < pts[0][0]) return before; for (let i = 1; i < pts.length; i++) if (y <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; return b === a ? vb : va + (vb - va) * (y - a) / (b - a); } return pts[pts.length - 1][1]; };
    const yearWord = y => fmt(Math.round(y), 0).replace(/\s/g, '');

    /* ═════════ ⏩ Course de barres animée ═════════ */
    function raceSeries(spec) {
        const m = new Map();
        rowsOf(spec).forEach(r => { const n = str(r.name, 60), y = yearOf(r.year), v = num(r.value); if (!n || y === null || !Number.isFinite(v)) return; const e = m.get(n) || {name: n, pts: [], color: ''}; e.pts.push([y, v]); if (!e.color) e.color = color(r.color, ''); m.set(n, e); });
        const list = [...m.values()]; list.forEach(e => { e.pts.sort((a, b) => a[0] - b[0]); if (spec.o?.cumul) { let s = 0; e.pts = e.pts.map(([y, v]) => [y, s += v]); } });
        return list;
    }
    function barrace(spec, W, fs) {
        const o = spec.o || {}, S = raceSeries(spec); if (!S.length) return empty(W, fs, 'Ajoute des lignes : un nom, une année, une valeur.');
        const ys = S.flatMap(s => s.pts.map(p => p[0])), a = Math.min(...ys), b = Math.max(...ys), Y = shownYear(o, a, b);
        const N = clamp(Math.round(n0(o.top, 8)), 3, 20);
        const vals = S.map((s, i) => ({s, i, v: interp(s.pts, Y, 0)})).filter(x => Number.isFinite(x.v) && x.v > 0).sort((p, q) => q.v - p.v || p.s.name.localeCompare(q.s.name)).slice(0, N);
        const maxAll = Math.max(1e-9, ...S.flatMap(s => s.pts.map(p => p[1]))), maxV = o.scale === 'fixed' ? maxAll : Math.max(1e-9, ...vals.map(x => x.v));
        const bh = clamp(fs * 1.9, 14, 40), gap = bh * .3, lw = clamp(Math.max(...S.map(s => textW(s.name, fs * .9))) + fs, W * .14, W * .34), x0 = lw, x1 = W - fs * 4.2, unit = str(o.unit, 20);
        let svg = `<g data-l17-year="${r1(Y)}">`;
        vals.forEach((x, k) => { const y = k * (bh + gap), w = Math.max(1, (x1 - x0) * x.v / maxV), c = pick(spec, x.i, x.s.color);
            svg += `<g data-l17-bar="${esc(x.s.name)}">${tip(`${x.s.name} : ${fmtV(x.v)}${unit ? ' ' + unit : ''} (${yearWord(Y)})`)}<rect x="${r1(x0)}" y="${r1(y)}" width="${r1(w)}" height="${r1(bh)}" fill="${c}" stroke="${INK}" stroke-width=".8"/>`
                + T(x0 - fs * .4, y + bh / 2, cut(x.s.name, lw - fs * .6, fs * .9), {anchor: 'end', size: fs * .9, weight: 600})
                + T(x0 + w + fs * .3, y + bh / 2, fmtV(x.v) + (unit ? ' ' + unit : ''), {anchor: 'start', size: fs * .82, fill: MUTED}) + '</g>'; });
        const H = Math.max(N * (bh + gap), fs * 4);
        svg += T(W - fs * .3, H - fs * 1.4, yearWord(Y), {anchor: 'end', size: clamp(fs * 3.4, 20, W * .12), weight: 800, fill: INK, op: .22}) + '</g>';
        return {h: H, svg, legend: [], desc: i18n('Course de barres : {n} noms, année {y}.', {n: S.length, y: yearWord(Y)})};
    }
    const sampleRace = () => {
        const names = ['Jean', 'Marie', 'Pierre', 'Anne', 'Antoine', 'Catherine', 'François', 'Louise', 'Jeanne', 'Joseph'], rows = [], r = rnd('race');
        names.forEach((n, i) => { for (let d = 1750; d <= 1900; d += 10) { const trend = i % 3 === 0 ? (1900 - d) / 30 : i % 3 === 1 ? (d - 1750) / 25 : 3 + Math.sin(d / 30 + i) * 2; rows.push({name: n, year: String(d), value: String(Math.max(0, Math.round(trend + r() * 4)))}); } });
        return {o: {title: i18n('Les prénoms les plus donnés, décennie après décennie'), cumul: true, top: 8, unit: i18n('enfants'), time: {show: true}}, rows};
    };
    async function raceFrom(spec, key) {
        const D = await base(), rows = [], m = new Map();
        const keyOf = key === 'first' ? p => String(p.f || '').split(/[\s-]+/)[0] : key === 'place' ? p => D.placeName(p.bp).split(',')[0].trim() : p => String(p.l || '').trim().toUpperCase();
        D.people.forEach(p => { if (!Number.isFinite(p.by) || D.isLiving(p)) return; const k = keyOf(p); if (!k) return; const d = Math.floor(p.by / 10) * 10, e = m.get(k) || new Map(); e.set(d, (e.get(d) || 0) + 1); m.set(k, e); });
        const top = [...m.entries()].map(([k, e]) => [k, [...e.values()].reduce((x, y) => x + y, 0), e]).sort((x, y) => y[1] - x[1]).slice(0, 15);
        if (!top.length) throw new Error(i18n('Pas assez de naissances datées dans ta base.'));
        const decs = [...new Set(top.flatMap(t => [...t[2].keys()]))].sort((x, y) => x - y);
        top.forEach(([k, , e]) => decs.forEach(d => rows.push({name: k, year: String(d), value: String(e.get(d) || 0)})));
        const t = {first: 'Les prénoms les plus donnés, décennie après décennie', place: 'Les lieux de naissance, décennie après décennie', name: 'Les noms de famille, décennie après décennie'}[key];
        return {...spec, rows, o: {...(spec.o || {}), title: i18n(t), cumul: true, unit: i18n('naissances'), time: {...(spec.o?.time || {}), show: true}}};
    }

    /* ═════════ 🫧 Bulles qui bougent dans le temps ═════════ */
    function bubblemove(spec, W, fs) {
        const o = spec.o || {}, m = new Map();
        rowsOf(spec).forEach(r => { const n = str(r.name, 60), y = yearOf(r.year), x = num(r.x), v = num(r.y), s = num(r.size); if (!n || y === null || !Number.isFinite(x) || !Number.isFinite(v)) return; const e = m.get(n) || {name: n, group: str(r.group, 60), color: '', px: [], py: [], ps: []}; e.px.push([y, x]); e.py.push([y, v]); e.ps.push([y, Number.isFinite(s) ? Math.max(0, s) : 1]); if (!e.color) e.color = color(r.color, ''); if (!e.group) e.group = str(r.group, 60); m.set(n, e); });
        const S = [...m.values()]; if (!S.length) return empty(W, fs, 'Ajoute des lignes : un nom, une année, deux chiffres (x, y) et une taille.');
        S.forEach(e => ['px', 'py', 'ps'].forEach(k => e[k].sort((a, b) => a[0] - b[0])));
        const ys = S.flatMap(e => e.px.map(p => p[0])), a = Math.min(...ys), b = Math.max(...ys), Y = shownYear(o, a, b);
        const logX = !!o.logX, X = S.flatMap(e => e.px.map(p => p[1])).filter(v => !logX || v > 0), V = S.flatMap(e => e.py.map(p => p[1]));
        if (!X.length) return empty(W, fs, 'L’échelle logarithmique demande des valeurs plus grandes que 0.');
        const padR = (a, b) => { const d = (b - a) || Math.abs(a) || 1; return [a - d * .12, b + d * .12]; }, lx = logX ? padR(Math.log10(Math.min(...X)), Math.log10(Math.max(...X))) : padR(Math.min(...X), Math.max(...X)), ly = padR(Math.min(...V), Math.max(...V));
        const tx = ticks(lx[0], lx[1], logX ? 5 : 6), ty = ticks(ly[0], ly[1], 5);
        const L = fs * 3.4, B = fs * 3, Hp = clamp(W * .62, 220, 640), Wp = W - L - fs;
        const sx = v => L + ((logX ? Math.log10(Math.max(v, 1e-9)) : v) - tx.lo) / ((tx.hi - tx.lo) || 1) * Wp, sy = v => Hp - (v - ty.lo) / ((ty.hi - ty.lo) || 1) * Hp;
        const groups = [...new Set(S.map(e => e.group).filter(Boolean))], gc = g => pick(spec, Math.max(0, groups.indexOf(g)), '');
        const sMax = Math.max(1e-9, ...S.flatMap(e => e.ps.map(p => p[1]))), rMax = clamp(W * .055, 10, 46) * clamp(n0(o.bubble, 1), .3, 3);
        let svg = T(L + Wp / 2, Hp / 2, yearWord(Y), {size: clamp(Hp * .32, 30, 180), weight: 800, fill: INK, op: .1});
        tx.ticks.forEach(t => { const v = logX ? 10 ** t : t, x = sx(v); if (x < L - 1 || x > L + Wp + 1) return; svg += `<line x1="${r1(x)}" y1="0" x2="${r1(x)}" y2="${r1(Hp)}" stroke="${LINE}" stroke-width=".6"/>` + T(x, Hp + fs * .9, fmtV(v), {size: fs * .75, fill: MUTED}); });
        ty.ticks.forEach(t => { const y = sy(t); svg += `<line x1="${r1(L)}" y1="${r1(y)}" x2="${r1(L + Wp)}" y2="${r1(y)}" stroke="${LINE}" stroke-width=".6"/>` + T(L - fs * .3, y, fmtV(t), {size: fs * .75, fill: MUTED, anchor: 'end'}); });
        svg += `<rect x="${r1(L)}" y="0" width="${r1(Wp)}" height="${r1(Hp)}" fill="none" stroke="${INK}" stroke-width="1"/>`;
        svg += T(L + Wp / 2, Hp + fs * 2.1, str(o.xLabel, 60) || 'x', {size: fs * .85, weight: 700}) + T(fs * .6, Hp / 2, str(o.yLabel, 60) || 'y', {size: fs * .85, weight: 700, rotate: -90});
        const now = S.map((e, i) => ({e, i, x: interp(e.px, Y, NaN), y: interp(e.py, Y, NaN), s: interp(e.ps, Y, NaN)})).filter(p => Number.isFinite(p.x) && Number.isFinite(p.y) && (!logX || p.x > 0)).sort((p, q) => q.s - p.s);
        if (o.trails !== false) S.forEach((e, i) => { const pts = e.px.filter(p => p[0] <= Y + 1e-9).map(([y0, x]) => [sx(x), sy(interp(e.py, y0, NaN))]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y)); const cur = now.find(p => p.e === e); if (cur) pts.push([sx(cur.x), sy(cur.y)]);
            if (pts.length > 1) svg += `<polyline points="${pts.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' ')}" fill="none" stroke="${e.group ? gc(e.group) : pick(spec, i, e.color)}" stroke-width="1.2" stroke-opacity=".45"/>`; });
        const clip = uid('l17bc'); svg += `<clipPath id="${clip}"><rect x="${r1(L)}" y="0" width="${r1(Wp)}" height="${r1(Hp)}"/></clipPath><g clip-path="url(#${clip})">`;
        now.forEach(p => { const c = p.e.color || (p.e.group ? gc(p.e.group) : pick(spec, p.i, '')), r = Math.max(3, Math.sqrt(Math.max(0, p.s) / sMax) * rMax), x = sx(p.x), y = sy(p.y);
            svg += `<g data-l17-bubble="${esc(p.e.name)}">${tip(`${p.e.name} (${yearWord(Y)}) : ${str(o.xLabel, 40) || 'x'} ${fmtV(p.x)} · ${str(o.yLabel, 40) || 'y'} ${fmtV(p.y)} · ${str(o.sizeLabel, 40) || i18n('taille')} ${fmtV(p.s)}`)}<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${c}" fill-opacity=".72" stroke="${INK}" stroke-width=".9"/>`
                + (o.names === false ? '' : T(x, y - r - fs * .55, cut(p.e.name, W * .3, fs * .78), {size: fs * .78, weight: 600})) + '</g>'; });
        svg += '</g>';
        return {h: Hp + fs * 2.8, svg, legend: legendOf(groups.map(g => [g, gc(g)])), desc: i18n('Bulles qui bougent : {n} bulles, année {y}.', {n: S.length, y: yearWord(Y)})};
    }
    const sampleBubbles = () => { const fam = [['MAZAUD', 'Cantal'], ['LACOMBE', 'Cantal'], ['DURAND', 'Paris'], ['VALOMBRE', 'Lyon']], rows = [];
        fam.forEach(([n, g], i) => { for (let d = 1780; d <= 1900; d += 20) { const t = (d - 1780) / 120; rows.push({name: n, year: String(d), x: String(r1(5.6 - t * (2 + i * .5) + (i % 2) * .4)), y: String(Math.round(38 + t * (14 + i * 3) + i)), size: String(Math.round(10 + (i + 1) * 6 * (1 + t * (i % 2 ? 1.5 : .6)))), group: g}); } });
        return {o: {title: i18n('Quatre familles, de 1780 à 1900'), xLabel: i18n('Enfants par mère'), yLabel: i18n('Âge moyen au décès'), sizeLabel: i18n('Naissances'), time: {show: true}}, rows}; };
    async function bubblesFrom(spec) {
        const D = await base(), keep = new Map();
        D.people.forEach(p => { if (D.isLiving(p)) return; const s = String(p.l || '').trim().toUpperCase(); if (s && Number.isFinite(p.by)) keep.set(s, (keep.get(s) || 0) + 1); });
        const top = [...keep.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0]); if (!top.length) throw new Error(i18n('Pas assez de naissances datées dans ta base.'));
        const rows = [];
        top.forEach(sur => { const ps = D.people.filter(p => String(p.l || '').trim().toUpperCase() === sur && Number.isFinite(p.by)); const by = new Map();
            ps.forEach(p => { const d = Math.floor(p.by / 20) * 20; if (!by.has(d)) by.set(d, []); by.get(d).push(p); });
            [...by.entries()].sort((a, b) => a[0] - b[0]).forEach(([d, list]) => { const ages = list.filter(p => Number.isFinite(p.dy) && p.dy >= p.by).map(p => p.dy - p.by), mothers = list.filter(p => p.g === 'f'), kids = mothers.map(m => (D.kids.get(m.id) || []).length);
                if (!ages.length) return; rows.push({name: sur, year: String(d), x: String(r1(kids.length ? kids.reduce((a, b) => a + b, 0) / kids.length : 0)), y: String(r1(ages.reduce((a, b) => a + b, 0) / ages.length)), size: String(list.length), group: ''}); }); });
        if (!rows.length) throw new Error(i18n('Pas assez de personnes avec leurs deux dates.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Mes familles, génération après génération'), xLabel: i18n('Enfants par mère'), yLabel: i18n('Âge moyen au décès'), sizeLabel: i18n('Naissances'), time: {...(spec.o?.time || {}), show: true}}};
    }

    /* ═════════ ▦ Ma vie en semaines ═════════ */
    const UNITS = {weeks: 52, months: 12, years: 1};
    function lifeweeks(spec, W, fs) {
        const o = spec.o || {}, b0 = yearOf(o.birth); if (b0 === null) return empty(W, fs, 'Écris la date de naissance dans les réglages (« Né le »).');
        const unit = UNITS[o.unit] ? o.unit : 'months', per = UNITS[unit], maxAge = clamp(Math.round(n0(o.maxAge, 90)), 20, 120);
        const endY = yearOf(o.end), last = endY !== null ? endY : Math.min(NOWY + new Date().getMonth() / 12, b0 + maxAge), lived = Math.max(0, (last - b0) * per);
        const total = maxAge * per, cols = unit === 'years' ? 10 : per, rowsN = Math.ceil(total / cols);
        const blocks = unit === 'months' ? (W >= 620 ? 3 : 2) : 1, perBlock = Math.ceil(rowsN / blocks), lab = fs * 2.2, gapB = fs * 1.2;
        const cs = clamp((W - blocks * lab - (blocks - 1) * gapB) / (blocks * cols), 3, fs * 3.2), gap = cs > 6 ? Math.max(.6, cs * .14) : .4;
        const ev = rowsOf(spec).map((r, i) => { const a = yearOf(r.date), e = yearOf(r.end); return a === null ? null : {i, a: Math.floor((a - b0) * per), e: e === null ? Math.floor((a - b0) * per) : Math.floor((e - b0) * per), label: str(r.label, 80), c: pick(spec, i, r.color)}; }).filter(Boolean);
        const cellC = t => { const e = ev.find(x => t >= x.a && t <= x.e); return e ? e.c : null; };
        const lvC = color(o.livedColor, '#9aa4b1');
        let svg = '';
        for (let t = 0; t < total; t++) {
            const row = Math.floor(t / cols), col = t % cols, bk = Math.floor(row / perBlock), rr = row % perBlock;
            const x = bk * (lab + cols * cs + gapB) + lab + col * cs, y = rr * cs, ec = cellC(t);
            const fill = ec || (t < lived ? lvC : '#ffffff');
            svg += `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(cs - gap)}" height="${r1(cs - gap)}" fill="${fill}"${ec || t >= lived ? ` stroke="${ec ? INK : LINE}" stroke-width="${ec ? .5 : .6}"` : ''}/>`;
            if (col === 0 && (unit === 'years' || row % (unit === 'weeks' ? 5 : 5) === 0)) svg += T(bk * (lab + cols * cs + gapB) + lab - fs * .3, y + cs / 2, unit === 'years' ? String(row * 10) : String(row), {size: clamp(cs * .9, 6, fs * .8), fill: MUTED, anchor: 'end'});
        }
        const H = Math.min(perBlock, rowsN) * cs, who = str(o.who, 80);
        const sum = i18n(unit === 'weeks' ? 'Une case = une semaine ; une ligne = une année.' : unit === 'months' ? 'Une case = un mois ; une ligne = une année.' : 'Une case = une année ; une ligne = dix ans.');
        svg += T(0, H + fs * 1.1, (who ? who + ' — ' : '') + sum, {size: fs * .8, fill: MUTED, anchor: 'start'});
        const seen = new Map(); ev.forEach(e => { if (e.label && !seen.has(e.label)) seen.set(e.label, e.c); });
        return {h: H + fs * 1.8, svg, legend: legendOf([[i18n('Vécu'), lvC], ...seen.entries()]), desc: i18n('Une vie en cases : {n} cases.', {n: total})};
    }
    const sampleWeeks = () => ({o: {title: i18n('La vie de Jean MAZAUD, mois par mois'), who: 'Jean MAZAUD', birth: '1832-03-14', end: '1901-11-02', unit: 'months', maxAge: 80}, rows: [
        {date: '1838-10', end: '1844-07', label: i18n('École du village'), color: '#edc948'}, {date: '1852-09', end: '1859-08', label: i18n('Service militaire'), color: '#59a14f'}, {date: '1860-05-12', label: i18n('Mariage'), color: '#e15759'},
        {date: '1861-02', label: i18n('Naissance d’un enfant'), color: '#4e79a7'}, {date: '1863-07', label: i18n('Naissance d’un enfant'), color: '#4e79a7'}, {date: '1866-12', label: i18n('Naissance d’un enfant'), color: '#4e79a7'},
        {date: '1871-04', end: '1871-09', label: i18n('Départ pour Paris'), color: '#b07aa1'}, {date: '1889-01', label: i18n('Décès de l’épouse'), color: '#1d1d1f'}]});
    async function weeksFrom(spec, key) {
        const D = await base(), root = rootOf(D), p = key === 'fa' ? D.byId.get(root.fa) : key === 'mo' ? D.byId.get(root.mo) : root;
        if (!p) throw new Error(i18n('Cette personne n’est pas dans ta base.'));
        if (D.isLiving(p)) throw new Error(i18n('C’est une personne vivante : sa vie n’est pas prise. Remplis le tableau à la main si tu veux.'));
        if (!Number.isFinite(p.by)) throw new Error(i18n('Il faut au moins l’année de naissance.'));
        const rows = [];
        D.couples.filter(c => c[0] === p.id || c[1] === p.id).forEach(c => rows.push({date: String(c[2]), label: i18n('Mariage'), color: '#e15759'}));
        (D.kids.get(p.id) || []).map(id => D.byId.get(id)).filter(k => k && Number.isFinite(k.by)).sort((a, b) => a.by - b.by).forEach(k => rows.push({date: k.bt && /^\d{4}-\d{2}/.test(k.bt) ? k.bt : String(k.by), label: i18n('Naissance d’un enfant'), color: '#4e79a7'}));
        D.events.filter(e => e[0] === p.id && /resi|cens|occu|prof|mili|emig|immi/.test(String(e[2]))).slice(0, 12).forEach(e => rows.push({date: String(e[1]), label: /mili/.test(e[2]) ? i18n('Service militaire') : /emig|immi|resi/.test(e[2]) ? i18n('Changement de domicile') : /cens/.test(e[2]) ? i18n('Recensement') : i18n('Métier'), color: /mili/.test(e[2]) ? '#59a14f' : '#b07aa1'}));
        const age = Number.isFinite(p.dy) ? p.dy - p.by : 0;
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('La vie de {name}, mois par mois', {name: D.nameOf(p)}), who: D.nameOf(p), birth: p.bt && /^\d{4}-\d{2}/.test(p.bt) ? p.bt : String(p.by), end: Number.isFinite(p.dy) ? (p.dt && /^\d{4}-\d{2}/.test(p.dt) ? p.dt : String(p.dy)) : '', maxAge: clamp(Math.ceil((age + 5) / 10) * 10, 40, 110)}};
    }

    /* ═════════ 🏞 Rivière de vie ═════════ */
    function liferiver(spec, W, fs) {
        const o = spec.o || {}, ev = rowsOf(spec).map((r, i) => ({i, y: yearOf(r.date), d: num(r.change), label: str(r.label, 80)})).filter(e => e.y !== null).sort((a, b) => a.y - b.y || a.i - b.i);
        if (!ev.length) return empty(W, fs, 'Ajoute des moments : une date, ce qui change (+1 à un mariage ou une naissance, −1 à un départ) et un texte.');
        const start = Math.max(0, n0(o.start, 1)), a = ev[0].y, bEnd = yearOf(o.end), b = Math.max(bEnd !== null ? bEnd : ev[ev.length - 1].y + 3, a + 1);
        const steps = []; let s = start; steps.push([a, s]); ev.forEach(e => { if (Number.isFinite(e.d) && e.d) { s = Math.max(0, s + e.d); steps.push([e.y, s]); } e.size = s; });
        const maxS = Math.max(1, ...steps.map(x => x[1])), L = fs, Wp = W - 2 * fs, x = y => L + (y - a) / (b - a) * Wp;
        const band = clamp(W * .26, 70, 240), unitW = band / maxS / 2, lab = fs * 5.2, cy = lab + band / 2 + fs;
        const ramp = Math.max((b - a) / 120, .4), pts = []; let prev = start;
        steps.forEach(([y, v], k) => { if (k === 0) { pts.push([a, v]); prev = v; return; } pts.push([Math.max(a, y - ramp), prev]); pts.push([y, v]); prev = v; }); pts.push([b, prev]);
        const hw = v => Math.max(1.5, v * unitW);
        const top = pts.map(([y, v]) => `${r1(x(y))},${r1(cy - hw(v))}`), bot = pts.slice().reverse().map(([y, v]) => `${r1(x(y))},${r1(cy + hw(v))}`);
        const rc = color(o.riverColor, '#4e79a7'), gid = uid('l17rv');
        let svg = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(rc, '#ffffff', .45)}"/><stop offset=".5" stop-color="${rc}"/><stop offset="1" stop-color="${mix(rc, '#ffffff', .45)}"/></linearGradient></defs>`;
        svg += `<path d="M${top.join('L')}L${bot.join('L')}Z" fill="url(#${gid})" stroke="${mix(rc, INK, .4)}" stroke-width="1.2" stroke-linejoin="round"/>`;
        const lvl = [[], []], fl = fs * .78;
        ev.forEach((e, k) => { if (!e.label && !Number.isFinite(e.d)) return; const up = k % 2 === 0, txt = `${yearWord(e.y)} · ${e.label}${Number.isFinite(e.d) && e.d ? ` (${e.d > 0 ? '+' : ''}${fmt(e.d, 0)})` : ''}`, w = Math.min(textW(txt, fl), W * .45), xx = x(e.y);
            const side = lvl[up ? 0 : 1]; let row = 0; while (side.some(q => q.row === row && Math.abs(q.x - xx) < (q.w + w) / 2 + fs * .5) && row < 3) row++; side.push({x: xx, w, row});
            const ty = up ? cy - band / 2 - fs * (1.1 + row * 1.35) : cy + band / 2 + fs * (1.1 + row * 1.35), ey = up ? cy - hw(e.size) : cy + hw(e.size);
            const tx = clamp(xx, w / 2, W - w / 2);
            svg += `<line x1="${r1(xx)}" y1="${r1(ey)}" x2="${r1(xx)}" y2="${r1(ty + (up ? fl * .6 : -fl * .6))}" stroke="${MUTED}" stroke-width=".7" stroke-dasharray="2 2"/>` + T(tx, ty, cut(txt, W * .45, fl), {size: fl}); });
        const yAx = cy + band / 2 + fs * 5.6;
        svg += yearAxis(a, b, x, yAx, fs);
        if (o.who) svg += T(L, fs * .7, str(o.who, 80), {anchor: 'start', size: fs * .85, weight: 700});
        return {h: yAx + fs * 1.6, svg, legend: [], desc: i18n('Rivière de vie : de {a} à {b}, jusqu’à {n} personnes au foyer.', {a: yearWord(a), b: yearWord(b), n: maxS})};
    }
    const sampleRiver = () => ({o: {title: i18n('La rivière de vie de Jean MAZAUD'), who: 'Jean MAZAUD (1832-1901)', start: 1, end: '1901'}, rows: [
        ['1832', '', 'Naissance'], ['1860', '1', 'Mariage avec Marie LACOMBE'], ['1861', '1', 'Naissance de Pierre'], ['1863', '1', 'Naissance d’Anne'], ['1866', '1', 'Naissance de Louise'], ['1869', '1', 'Naissance d’Antoine'],
        ['1872', '-1', 'Décès d’Antoine'], ['1886', '-1', 'Pierre part pour Paris'], ['1888', '-1', 'Mariage d’Anne'], ['1889', '-1', 'Décès de Marie'], ['1893', '-1', 'Mariage de Louise']].map(([date, change, label]) => ({date, change, label: i18n(label)}))});
    async function riverFrom(spec) {
        const D = await base(), p = rootOf(D); if (D.isLiving(p)) throw new Error(i18n('C’est une personne vivante : sa vie n’est pas prise. Remplis le tableau à la main si tu veux.'));
        if (!Number.isFinite(p.by)) throw new Error(i18n('Il faut au moins l’année de naissance.'));
        const end = Number.isFinite(p.dy) ? p.dy : p.by + 80, rows = [{date: String(p.by), change: '', label: i18n('Naissance')}];
        D.couples.filter(c => (c[0] === p.id || c[1] === p.id) && c[2] >= p.by && c[2] <= end).forEach(c => { const sp = D.byId.get(c[0] === p.id ? c[1] : c[0]); rows.push({date: String(c[2]), change: '1', label: i18n('Mariage avec {name}', {name: D.nameOf(sp)})}); if (sp && Number.isFinite(sp.dy) && sp.dy <= end) rows.push({date: String(sp.dy), change: '-1', label: i18n('Décès de {name}', {name: D.nameOf(sp)})}); });
        (D.kids.get(p.id) || []).map(id => D.byId.get(id)).filter(k => k && Number.isFinite(k.by) && k.by <= end).forEach(k => {
            rows.push({date: String(k.by), change: '1', label: i18n('Naissance de {name}', {name: D.nameOf(k)})});
            const leave = Number.isFinite(k.dy) && k.dy <= end && k.dy < k.by + 20 ? [k.dy, i18n('Décès de {name}', {name: D.nameOf(k)})] : (() => { const m = D.couples.find(c => (c[0] === k.id || c[1] === k.id)); return m && m[2] <= end ? [m[2], i18n('Mariage de {name}', {name: D.nameOf(k)})] : Number.isFinite(k.dy) && k.dy <= end ? [k.dy, i18n('Décès de {name}', {name: D.nameOf(k)})] : null; })();
            if (leave) rows.push({date: String(leave[0]), change: '-1', label: leave[1]}); });
        rows.sort((a, b) => Number(a.date) - Number(b.date));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('La rivière de vie de {name}', {name: D.nameOf(p)}), who: D.nameOf(p), start: 1, end: String(end)}};
    }

    /* ═════════ 🚆 Graphique de Marey ═════════ */
    const minutes = v => { const t = String(v ?? '').trim().toLowerCase(); const m = t.match(/^(\d{1,2})\s*(?:h|:|\.)\s*(\d{1,2})?/); if (!m) return NaN; const h = +m[1], mi = +(m[2] || 0); return h <= 47 && mi < 60 ? h * 60 + mi : NaN; };
    const hhmm = m => `${Math.floor(m / 60) % 24} h ${String(Math.round(m % 60)).padStart(2, '0')}`;
    function marey(spec, W, fs) {
        const o = spec.o || {}, st = rowsOf(spec, 'stations', 200).map(r => ({name: str(r.name, 60), km: num(r.km)})).filter(s => s.name && Number.isFinite(s.km));
        if (st.length < 2) return empty(W, fs, 'Ajoute au moins deux gares, avec leur distance (km) depuis la première.');
        const byName = new Map(st.map(s => [fold(s.name), s])), trains = new Map(); let lost = 0;
        rowsOf(spec, 'rows', 3000).forEach(r => { const t = str(r.train, 60) || '—', s = byName.get(fold(r.station)), m = minutes(r.time); if (!s || !Number.isFinite(m)) { lost++; return; } const e = trains.get(t) || {name: t, color: '', pts: []}; e.pts.push([m, s.km]); if (!e.color) e.color = color(r.color, ''); trains.set(t, e); });
        const T0 = [...trains.values()].filter(t => t.pts.length > 1); if (!T0.length) return empty(W, fs, 'Ajoute des passages : le train, la gare et l’heure (« 6 h 10 » ou « 06:10 »).');
        T0.forEach(t => t.pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]));
        const allM = T0.flatMap(t => t.pts.map(p => p[0])), m0 = Math.floor(Math.min(...allM) / 60) * 60, m1 = Math.ceil(Math.max(...allM) / 60) * 60;
        const kms = st.map(s => s.km), k0 = Math.min(...kms), k1 = Math.max(...kms);
        const lab = clamp(Math.max(...st.map(s => textW(s.name, fs * .82))) + fs, W * .16, W * .34), Wp = W - lab - fs, Hp = clamp(st.length * fs * 2.6, 160, 720), top = fs * 1.4;
        const X = m => lab + (m - m0) / ((m1 - m0) || 60) * Wp, Y = k => top + (k - k0) / ((k1 - k0) || 1) * Hp;
        let svg = '';
        for (let m = m0; m <= m1; m += 15) { const major = m % 60 === 0, x = X(m); if (!major && Wp / ((m1 - m0) / 15) < 8) continue;
            svg += `<line x1="${r1(x)}" y1="${r1(top)}" x2="${r1(x)}" y2="${r1(top + Hp)}" stroke="${major ? '#9aa4b1' : LINE}" stroke-width="${major ? .8 : .4}"/>`; if (major) svg += T(x, top - fs * .7, hhmm(m), {size: fs * .72, fill: MUTED}); }
        st.forEach(s => { const y = Y(s.km); svg += `<line x1="${r1(lab)}" y1="${r1(y)}" x2="${r1(lab + Wp)}" y2="${r1(y)}" stroke="#9aa4b1" stroke-width=".7"/>` + T(lab - fs * .4, y, cut(s.name, lab - fs * .6, fs * .82), {anchor: 'end', size: fs * .82, weight: 600}) + T(lab - fs * .4, y + fs * .75, `${fmt(s.km, 1)} km`, {anchor: 'end', size: fs * .6, fill: MUTED}); });
        svg += `<rect x="${r1(lab)}" y="${r1(top)}" width="${r1(Wp)}" height="${r1(Hp)}" fill="none" stroke="${INK}" stroke-width="1"/>`;
        // 🎬 l'heure lue (o.avance) : les trains roulent, leur trajet à venir reste pâle ; entre deux gares, la place est calculée
        const AX = ext.animeConstruit, av = AX?.av(o) ?? null, a0 = Math.min(...allM), a1 = Math.max(...allM), now = av === null ? null : a0 + (a1 - a0) * av; let locos = '';
        T0.forEach((t, i) => { const c = pick(spec, i, t.color), pts = t.pts.map(([m, k]) => `${r1(X(m))},${r1(Y(k))}`).join(' '), [fm, fk] = t.pts[0];
            if (now !== null) { const j = t.pts.findIndex(p => p[0] > now), P0 = j < 0 ? t.pts : t.pts.slice(0, j), a = t.pts[j - 1], b = t.pts[j], on = j > 0 ? [now, a[1] + (b[1] - a[1]) * (now - a[0]) / ((b[0] - a[0]) || 1)] : null, done = [...P0, ...(on ? [on] : [])];
                svg += `<g data-l17-train="${esc(t.name)}"><polyline points="${pts}" fill="none" stroke="${c}" stroke-opacity=".22" stroke-width="1.4"/>${done.length > 1 ? `<polyline points="${done.map(([m, k]) => `${r1(X(m))},${r1(Y(k))}`).join(' ')}" fill="none" stroke="${c}" stroke-width="${r1(clamp(n0(o.lineW, 2.2), .5, 8))}" stroke-linejoin="round"/>` : ''}</g>`;
                const at = on || (j < 0 && now - t.pts.at(-1)[0] < 6 ? t.pts.at(-1) : null); if (at) locos += `<g class="dga-loco"><circle cx="${r1(X(at[0]))}" cy="${r1(Y(at[1]))}" r="${r1(fs * .85)}" fill="#ffffff" stroke="${c}" stroke-width="2"/>${T(X(at[0]), Y(at[1]) + fs * .05, '🚂', {size: fs})}</g>` + (o.labels === false ? '' : AX.cap(X(at[0]) + (X(at[0]) > lab + Wp * .7 ? -fs * 1.1 : fs * 1.1), Y(at[1]) - fs * .9, cut(t.name, W * .25, fs * .72), fs * .72, {anchor: X(at[0]) > lab + Wp * .7 ? 'end' : 'start', fill: c}));
                return; }
            svg += `<g data-l17-train="${esc(t.name)}">${tip(`${t.name} : ${t.pts.map(([m, k]) => `${hhmm(m)} (${fmt(k, 1)} km)`).join(' → ')}`)}<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="${r1(clamp(n0(o.lineW, 2.2), .5, 8))}" stroke-linejoin="round"/>`
                + (o.labels === false ? '' : T(X(fm) + fs * .3, Y(fk) + (fk <= (k0 + k1) / 2 ? -fs * .55 : fs * .55), cut(t.name, W * .25, fs * .72), {anchor: 'start', size: fs * .72, weight: 700, fill: c})) + '</g>'; });
        if (now !== null) { AX.say(hhmm(now)); svg += `<line class="dga-now" x1="${r1(X(now))}" x2="${r1(X(now))}" y1="${r1(top)}" y2="${r1(top + Hp)}" stroke="#dc2626" stroke-width="1.4"/>` + locos + AX.cap(lab + Wp - fs * .4, top + Hp - fs * 1.2, hhmm(now), fs * 1.8, {fill: INK}) + AX.cap(lab + fs * .4, top + Hp - fs * .7, i18n('Entre deux gares, la place des trains est calculée.'), fs * .62, {anchor: 'start', fill: MUTED, weight: 400}); }
        const note = [str(o.note, 160), lost ? i18n('{n} passages sans gare ou sans heure reconnue.', {n: lost}) : ''].filter(Boolean).join(' · ');
        if (note) svg += T(0, top + Hp + fs * 1.1, note, {anchor: 'start', size: fs * .75, fill: MUTED, italic: true});
        return {h: top + Hp + fs * (note ? 1.8 : .6), svg, legend: [], desc: i18n('Graphique de Marey : {n} trains, {s} gares.', {n: T0.length, s: st.length})};
    }
    const sampleMarey = () => { const st = [['Aurillac', 0], ['Vic-sur-Cère', 19], ['Le Lioran', 38], ['Murat', 51], ['Neussargues', 61]], rows = [];
        const run = (train, start, speed, dir, color) => { let m = minutes(start); const seq = dir > 0 ? st : [...st].reverse(); seq.forEach(([n, k], i) => { if (i) m += Math.abs(k - seq[i - 1][1]) / speed * 60; rows.push({train, station: n, time: hhmm(m).replace(' h ', ':'), color}); if (i && i < seq.length - 1) { m += 2; rows.push({train, station: n, time: hhmm(m).replace(' h ', ':'), color}); } }); };
        run(i18n('Omnibus du matin'), '6:10', 38, 1, '#4e79a7'); run(i18n('Direct'), '8:05', 62, 1, '#e15759'); run(i18n('Omnibus du soir'), '7:00', 40, -1, '#59a14f'); run(i18n('Train de marchandises'), '6:40', 25, 1, '#9c755f');
        return {o: {title: i18n('Le voyage de Jean MAZAUD vers Neussargues en 1890'), note: i18n('Horaires inventés pour l’exemple.')}, stations: st.map(([name, km]) => ({name, km: String(km)})), rows}; };
    /** 🚇 les gares d'une ligne téléchargée (heritage-metros.js) ; des trains imaginés, à remplacer par les vrais horaires */
    async function mareyFromMetro(spec) {
        const M = ext.metros; if (!M?.installedList || !M?.load) throw new Error(i18n('Les réseaux de métro et de gares ne sont pas chargés.'));
        await M.refresh?.(); const ids = M.installedList();
        if (!ids.length) throw new Error(i18n('Aucun réseau téléchargé : installe d’abord une ville ou un pays (🧰 Données → 🚇 Stations, arrêts et gares). Sinon, remplis les gares à la main.'));
        if (!ext.openDialog) throw new Error(i18n('La fenêtre ne peut pas s’ouvrir.'));
        return new Promise((resolve, reject) => { let done = false;
            const linesOf = P => P.lines.filter(l => l.stops.length > 1).slice(0, 400).map(l => `<option value="${esc(l.id)}">${esc([l.ref, l.name].filter(Boolean).join(' — ') || l.id)} (${l.stops.length})</option>`).join('');
            ext.openDialog({eyebrow: `🚆 ${i18n('GRAPHIQUE DE MAREY')}`, title: i18n('Les gares d’une ligne'), submitLabel: i18n('Prendre cette ligne'),
                body: `<label>${esc(i18n('Réseau'))} <select name="pk" data-l17-pk>${ids.map(id => `<option value="${esc(id)}">${esc(M.entryOf?.(id)?.n || id)}</option>`).join('')}</select></label><label>${esc(i18n('Ligne'))} <select name="ln" data-l17-ln><option value="">…</option></select></label>
                    <label>${esc(i18n('Vitesse moyenne des trains imaginés (km/h)'))} <input type="number" name="v" value="30" min="5" max="300"></label><p class="muted"><small>${esc(i18n('Les gares et leurs distances viennent du réseau téléchargé ; les horaires sont imaginés : remplace-les par les vrais dans l’onglet Données.'))}</small></p>`,
                onOpen: d => { const sel = d.querySelector('[data-l17-pk]'), ln = d.querySelector('[data-l17-ln]'); const paint = () => M.load(sel.value).then(P => { ln.innerHTML = linesOf(P) || `<option value="">${esc(i18n('Pas de ligne dans ce réseau.'))}</option>`; }).catch(e => { ln.innerHTML = `<option value="">${esc(e.message)}</option>`; });
                    sel.addEventListener('change', paint); paint(); d.addEventListener('close', () => { if (!done) reject(new Error(i18n('Rien n’a été pris.'))); }); },
                onSubmit: async form => { const P = await M.load(form.querySelector('[name=pk]').value), L = P.byLine.get(form.querySelector('[name=ln]').value); if (!L) throw new Error(i18n('Choisis une ligne.'));
                    const stops = L.stops.map(id => P.byId.get(id)).filter(Boolean).slice(0, 80); let acc = 0; const stations = stops.map((s, i) => { if (i) acc += km([stops[i - 1].lat, stops[i - 1].lon], [s.lat, s.lon]); return {name: String(s.name).slice(0, 60), km: String(r1(acc))}; });
                    const v = clamp(n0(form.querySelector('[name=v]').value, 30), 5, 300), rows = [], names = stations.map(s => s.name);
                    [[6 * 60, 1], [8 * 60, 1], [7 * 60, -1], [9 * 60, -1]].forEach(([m0, dir], j) => { let m = m0; const seq = dir > 0 ? stations : [...stations].reverse(); seq.forEach((s, i) => { if (i) m += Math.abs(num(s.km) - num(seq[i - 1].km)) / v * 60 + .5; rows.push({train: i18n('Train {n}', {n: j + 1}), station: s.name, time: hhmm(m).replace(' h ', ':')}); }); });
                    done = true; resolve({...spec, stations, rows: names.length ? rows : [], o: {...(spec.o || {}), title: i18n('{line} : la marche des trains', {line: [L.ref, L.name].filter(Boolean).join(' — ') || L.id}), note: i18n('Gares : {src} ; horaires imaginés à {v} km/h.', {src: P.n, v})}}); return true; }});
        });
    }

    /* ═════════ 🌳 Arbre décoratif (feuilles et fleurs) ═════════ */
    function decotree(spec, W, fs) {
        const o = spec.o || {}, gens = clamp(Math.round(n0(o.gens, 4)), 2, 6), by = new Map();
        rowsOf(spec).forEach(r => { const s = Math.round(num(r.sosa)); if (s >= 1 && s < 2 ** gens && !by.has(s)) by.set(s, {name: str(r.name, 60), dates: str(r.dates, 30)}); });
        if (!by.size) return empty(W, fs, 'Ajoute des ancêtres : le numéro Sosa (1 = la personne, 2 = son père, 3 = sa mère…), le nom et les dates.');
        const H = Math.round(W * 1.02), cx = W / 2, trunkTop = H * .64, base = H - fs * 3.2, style = o.style || 'mixed';
        const tc = color(o.trunk, '#7a5232'), lc = color(o.leaf, '#5a9e4b'), fc = color(o.flower, '#e88fb0'), rMax = Math.min(W * .46, H * .5), vy = Math.min(1.2, (trunkTop - fs * (o.banner ? 5.4 : 2.4)) / rMax);
        const pos = new Map([[1, [cx, base - fs * 1.6, -Math.PI / 2]]]);
        for (let g = 1; g < gens; g++) { const n = 2 ** g, rr = gens > 2 ? rMax * (.42 + .58 * (g - 1) / (gens - 2)) : rMax * .6, a0 = Math.PI * 1.1, a1 = Math.PI * 1.9;
            for (let k = 0; k < n; k++) { const t = (k + .5) / n, ang = a0 + (a1 - a0) * t; pos.set(n + k, [cx + Math.cos(ang) * rr, trunkTop + Math.sin(ang) * rr * vy, ang]); } }
        let svg = `<rect x="0" y="0" width="${r1(W)}" height="${r1(H)}" fill="${color(o.bg, '#fbf7ec')}"/>`;
        const R0 = rnd('deco' + W); for (let i = 0; i < 26; i++) { const x = R0() * W, y = R0() * H * .95, a = R0() * 360, s = fs * (.5 + R0() * .6); svg += `<path d="M0,0 Q${r1(s)},${r1(-s * .6)} ${r1(s * 2)},0 Q${r1(s)},${r1(s * .6)} 0,0Z" transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(a)})" fill="${lc}" fill-opacity=".18"/>`; }
        svg += `<path d="M0,${r1(H - fs * 1.2)} Q${r1(W / 4)},${r1(H - fs * 2.2)} ${r1(W / 2)},${r1(H - fs * 1.4)} T${r1(W)},${r1(H - fs * 1.6)} L${r1(W)},${r1(H)} L0,${r1(H)}Z" fill="${mix(lc, '#ffffff', .35)}"/>`;
        const tw = W * .09; svg += `<path d="M${r1(cx - tw)},${r1(H - fs * 1.3)} C${r1(cx - tw * .45)},${r1(H * .78)} ${r1(cx - tw * .5)},${r1(trunkTop + fs * 3)} ${r1(cx - tw * .25)},${r1(trunkTop)} L${r1(cx + tw * .25)},${r1(trunkTop)} C${r1(cx + tw * .5)},${r1(trunkTop + fs * 3)} ${r1(cx + tw * .45)},${r1(H * .78)} ${r1(cx + tw)},${r1(H - fs * 1.3)}Z" fill="${tc}"/>`;
        // les branches : de l'enfant (ou du haut du tronc) vers chaque ancêtre
        for (let s = 2; s < 2 ** gens; s++) { const p = pos.get(s), c = s >> 1, q = c === 1 ? [cx, trunkTop] : pos.get(c); if (!p || !q) continue; const g = Math.floor(Math.log2(s)), w = Math.max(1.2, (gens - g + 1) * W / 260);
            if (!by.has(s) && o.empty === false) continue;
            svg += `<path d="M${r1(q[0])},${r1(q[1])} Q${r1((q[0] + p[0]) / 2)},${r1(Math.min(q[1], p[1]) - fs * .6)} ${r1(p[0])},${r1(p[1])}" fill="none" stroke="${tc}" stroke-width="${r1(w)}" stroke-linecap="round"${by.has(s) ? '' : ' stroke-opacity=".35"'}/>`; }
        const leaf = (x, y, ang, s, fill) => `<path d="M${r1(-s)},0 Q0,${r1(-s * .62)} ${r1(s)},0 Q0,${r1(s * .62)} ${r1(-s)},0Z" transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(ang * 180 / Math.PI + 90)})" fill="${fill}" stroke="${mix(fill, INK, .35)}" stroke-width=".8"/>`;
        const flower = (x, y, s, fill) => [0, 1, 2, 3, 4].map(i => { const a = i * Math.PI * 2 / 5 - Math.PI / 2; return `<circle cx="${r1(x + Math.cos(a) * s * .55)}" cy="${r1(y + Math.sin(a) * s * .55)}" r="${r1(s * .48)}" fill="${fill}" stroke="${mix(fill, INK, .3)}" stroke-width=".6"/>`; }).join('') + `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(s * .32)}" fill="#f6c945"/>`;
        for (let s = 2; s < 2 ** gens; s++) { const p = pos.get(s), d = by.get(s); if (!p) continue; const g = Math.floor(Math.log2(s)), rr = gens > 2 ? rMax * (.42 + .58 * (g - 1) / (gens - 2)) : rMax * .6, sz = clamp(Math.min(rr * Math.PI * .92 / 2 ** g * .3, rMax * .58 / Math.max(1, gens - 2) * .26), fs * .7, fs * 3);
            const isF = style === 'flowers' || (style === 'mixed' && s % 2 === 1);
            if (!d) { svg += `<circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="${r1(sz * .25)}" fill="${lc}" fill-opacity=".3"/>`; continue; }
            svg += `<g data-l17-sosa="${s}">${tip(`${s}. ${d.name}${d.dates ? ' (' + d.dates + ')' : ''}`)}${isF ? flower(p[0], p[1], sz * .95, fc) : leaf(p[0], p[1], p[2], sz * 1.15, mix(lc, '#ffffff', ((s * 37) % 5) / 14))}`;
            const f = clamp(sz * .42, 6, fs * .95), tw2 = Math.max(sz * 2.4, rr * Math.PI * .92 / 2 ** g * .95); svg += `${lines(p[0], p[1] + sz * (isF ? 1.25 : .95) + f * .6, wrap(d.name, tw2, f, 2), f, {weight: 700, fill: INK})}${d.dates && g <= 4 ? T(p[0], p[1] + sz * (isF ? 1.25 : .95) + f * 2.5, d.dates, {size: f * .82, fill: MUTED}) : ''}</g>`; }
        const me = by.get(1), mw = Math.min(W * .5, Math.max(textW(me?.name || '', fs * 1.1), textW(me?.dates || '', fs * .8)) + fs * 2.4);
        if (me) svg += `<g data-l17-sosa="1"><rect x="${r1(cx - mw / 2)}" y="${r1(base - fs * 2.6)}" width="${r1(mw)}" height="${r1(fs * 2.9)}" fill="#fffdf6" stroke="${tc}" stroke-width="2"/>${T(cx, base - fs * 1.75, cut(me.name, mw - fs, fs * 1.1), {size: fs * 1.1, weight: 800})}${me.dates ? T(cx, base - fs * .65, me.dates, {size: fs * .8, fill: MUTED}) : ''}</g>`;
        if (o.banner) { const bw = Math.min(W * .8, textW(o.banner, fs * 1.4) + fs * 3); svg += `<path d="M${r1(cx - bw / 2)},${r1(fs * .6)} H${r1(cx + bw / 2)} L${r1(cx + bw / 2 - fs)},${r1(fs * 1.9)} L${r1(cx + bw / 2)},${r1(fs * 3.2)} H${r1(cx - bw / 2)} L${r1(cx - bw / 2 + fs)},${r1(fs * 1.9)}Z" fill="${fc}" stroke="${mix(fc, INK, .4)}"/>` + T(cx, fs * 1.9, cut(o.banner, bw - fs * 2, fs * 1.3), {size: fs * 1.3, weight: 800, fill: contrast(fc)}); }
        return {h: H, svg, legend: [], desc: i18n('Arbre décoratif : {n} ancêtres sur {g} générations.', {n: by.size, g: gens})};
    }
    const FIRST = {m: ['Jean', 'Pierre', 'Antoine', 'François', 'Joseph', 'Louis', 'Jacques', 'Guillaume'], f: ['Marie', 'Anne', 'Louise', 'Catherine', 'Jeanne', 'Marguerite', 'Françoise', 'Élisabeth']};
    const SUR = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
    /** des ancêtres inventés (numéros Sosa), noms MAZAUD / LACOMBE / DURAND / VALOMBRE */
    function sampleAnc(gens, extra = () => ({})) {
        const out = [], sur = new Map([[1, 'MAZAUD']]);
        for (let s = 1; s < 2 ** gens; s++) { const g = Math.floor(Math.log2(s)), male = s === 1 || s % 2 === 0, last = s === 1 ? 'MAZAUD' : male ? sur.get(s >> 1) : SUR[(s * 7 + g) % 4];
            sur.set(s, last); const b = 1960 - g * 28 - (s % 5) * 2; out.push({sosa: String(s), name: `${FIRST[male ? 'm' : 'f'][(s * 3 + g) % 8]} ${last}`, dates: s === 1 ? `${b}` : `${b}–${b + 52 + (s % 23)}`, ...extra(s, g, male)}); }
        return out;
    }
    const sampleDeco = () => ({o: {title: '', banner: i18n('La famille MAZAUD'), gens: 4, style: 'mixed'}, rows: sampleAnc(4)});
    async function decoFrom(spec) {
        const D = await base(), root = rootOf(D), gens = clamp(Math.round(n0(spec.o?.gens, 4)), 2, 6), S = sosaOf(D, root, gens), rows = [];
        S.forEach((p, s) => { const liv = D.isLiving(p); rows.push({sosa: String(s), name: D.nameOf(p), dates: liv ? '' : [p.by, p.dy].filter(Number.isFinite).join('–')}); });
        return {...spec, rows, o: {...(spec.o || {}), gens, banner: i18n('La famille {name}', {name: String(root.l || '').toUpperCase() || D.nameOf(root)})}};
    }

    /* ═════════ ◎ Cercle des cousins ═════════ */
    const DEG_NAMES = ['Frères et sœurs', 'Cousins germains', 'Cousins issus de germains', 'Cousins issus d’issus de germains', 'Cousins au 5e degré'];
    const ANC_NAMES = ['les parents', 'les grands-parents', 'les arrière-grands-parents', 'les arrière-arrière-grands-parents', 'les trisaïeux'];
    function cousinring(spec, W, fs) {
        const o = spec.o || {}, maxD = clamp(Math.round(n0(o.maxDeg, 4)), 1, 5), list = rowsOf(spec, 'rows', 3000).map(r => ({d: Math.round(num(r.degree)), name: str(r.name, 60), side: /^(p|pere|père|f|father)/i.test(str(r.side)) ? 'p' : /^(m|mere|mère|mother)/i.test(str(r.side)) ? 'm' : ''})).filter(r => r.d >= 0 && r.d < maxD);
        if (!list.length) return empty(W, fs, 'Ajoute des cousins : le degré (0 = frères et sœurs, 1 = cousins germains, 2 = issus de germains…), le nom et le côté (père ou mère).');
        const S = Math.min(W, 900), cx = W / 2, cy = S / 2, r0 = S * .08, dr = (S / 2 - r0 - fs * .6) / maxD, pc = color(o.pColor, '#4e79a7'), mc = color(o.mColor, '#e15759'), uc = '#9c755f';
        let svg = '';
        for (let d = maxD - 1; d >= 0; d--) { const rr = r0 + dr * (d + 1); svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(rr)}" fill="${d % 2 ? '#f4f6f9' : '#ffffff'}" stroke="${LINE}" stroke-width="1"/>`; }
        svg += `<line x1="${r1(cx)}" y1="${r1(cy - S / 2 + fs)}" x2="${r1(cx)}" y2="${r1(cy + S / 2 - fs)}" stroke="${LINE}" stroke-dasharray="4 3"/>`;
        svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r0)}" fill="${INK}"/>` + T(cx, cy, cut(str(o.center, 30) || i18n('Moi'), r0 * 1.8, fs * .95), {size: fs * .95, weight: 800, fill: '#ffffff'});
        for (let d = 0; d < maxD; d++) {
            const ring = list.filter(r => r.d === d), rin = r0 + dr * d, rr = rin + dr * .24, p = ring.filter(r => r.side === 'p'), m = ring.filter(r => r.side === 'm'), u = ring.filter(r => !r.side);
            const place = (arr, a0, a1, c) => arr.forEach((r, i) => { const a = a0 + (a1 - a0) * (i + .5) / arr.length, x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr, dot = clamp(dr * .12, 2.2, fs * .55);
                svg += `<g data-l17-cousin="${d}">${tip(`${r.name || '?'} — ${i18n(DEG_NAMES[d])}`)}<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(dot)}" fill="${c}" stroke="${INK}" stroke-width=".6"/>`;
                const show = o.names === 'all' || (o.names !== 'none' && arr.length <= Math.max(3, Math.floor(rr * (a1 - a0) / (fs * 1.1))));
                if (show && r.name) { const f = clamp(dr * .16, 6, fs * .74), deg = a * 180 / Math.PI, flip = Math.cos(a) < 0; svg += T(x + Math.cos(a) * dot * 1.6, y + Math.sin(a) * dot * 1.6, cut(r.name, dr * .68, f), {size: f, anchor: flip ? 'end' : 'start', rotate: flip ? deg + 180 : deg}); }
                svg += '</g>'; });
            place(p, Math.PI * .6, Math.PI * 1.4, pc); place(m, -Math.PI * .4, Math.PI * .4, mc); place(u, Math.PI * .47, Math.PI * .53, uc);
            svg += T(cx, cy - rin - dr * .5, `${i18n(DEG_NAMES[d])} : ${ring.length}`, {size: clamp(dr * .15, 6.5, fs * .82), weight: 700, fill: MUTED});
        }
        const leg = [[i18n('Côté père'), pc], [i18n('Côté mère'), mc], ...(list.some(r => !r.side) ? [[i18n('Côté inconnu'), uc]] : [])];
        const note = [...Array(maxD).keys()].map(d => `${i18n(DEG_NAMES[d])} : ${i18n('ancêtres communs : {who}', {who: i18n(ANC_NAMES[d])})}`).join(' · ');
        return {h: S + fs * 2, svg: svg + lines(cx, S + fs * .8, wrap(note, W * .96, fs * .7, 2), fs * .7, {fill: MUTED}), legend: legendOf(leg), desc: i18n('Cercle des cousins : {n} personnes.', {n: list.length})};
    }
    const sampleCousins = () => { const rows = [], r = rnd('cousins'), cnt = [[2, 1], [5, 7], [11, 14], [18, 22]];
        cnt.forEach(([p, m], d) => { for (let i = 0; i < p + m; i++) { const side = i < p ? 'p' : 'm', male = r() > .5; rows.push({degree: String(d), name: `${FIRST[male ? 'm' : 'f'][Math.floor(r() * 8)]} ${side === 'p' ? (d ? SUR[(i + d) % 2 ? 0 : 3] : 'MAZAUD') : SUR[(i + d) % 2 ? 1 : 2]}`, side}); } });
        return {o: {title: i18n('Mes cousins, cercle après cercle'), center: 'Paul MAZAUD', maxDeg: 4}, rows}; };
    /** les parents de mon ancêtre de génération g, et les branches : [{anc, side, via}] — via = l'enfant de l'ancêtre par qui je descends */
    function relatives(D, root, maxG) {
        const desc = (id, depth) => { let cur = [id]; for (let i = 0; i < depth; i++) cur = cur.flatMap(x => D.kids.get(x) || []); return cur; };
        const anc = [[{p: root, side: '', via: null}]];
        for (let g = 1; g <= maxG; g++) anc.push(anc[g - 1].flatMap(a => [['fa', a.side || 'p'], ['mo', a.side || 'm']].map(([k, sd]) => { const q = D.byId.get(a.p[k]); return q ? {p: q, side: g === 1 ? (k === 'fa' ? 'p' : 'm') : sd, via: a.p.id} : null; }).filter(Boolean)));
        return {anc, desc};
    }
    async function cousinsFrom(spec) {
        const D = await base(), root = rootOf(D), maxD = clamp(Math.round(n0(spec.o?.maxDeg, 4)), 1, 5), {anc, desc} = relatives(D, root, maxD), seen = new Set([root.id]), rows = [];
        anc.flat().forEach(a => seen.add(a.p.id));
        for (let d = 0; d < maxD; d++) { const g = d + 1;
            (anc[g] || []).forEach(a => { (D.kids.get(a.p.id) || []).filter(k => k !== a.via).forEach(k => desc(k, d).forEach(id => { if (seen.has(id)) return; seen.add(id); const q = D.byId.get(id); if (q) rows.push({degree: String(d), name: D.nameOf(q), side: d === 0 ? '' : a.side}); })); }); }
        if (!rows.length) throw new Error(i18n('Aucun cousin trouvé : il faut les parents, les frères et sœurs, les oncles et tantes dans la base.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les cousins de {name}', {name: D.nameOf(root)}), center: D.nameOf(root)}};
    }

    /* ═════════ ▤ Tableau des parentés ═════════ */
    const ORD = ['', '', 'grand-', 'arrière-grand-', 'arrière-arrière-grand-'];
    /** la parenté de B pour A, quand A est à i générations de l'ancêtre commun et B à j : [masculin, féminin] */
    function kinTerm(i, j) {
        const desc = ['', ['enfant', 'enfant'], ['petit-enfant', 'petite-enfant'], ['arrière-petit-enfant', 'arrière-petite-enfant'], ['arrière-arrière-petit-enfant', 'arrière-arrière-petite-enfant']];
        const ascn = ['', ['père', 'mère'], ['grand-père', 'grand-mère'], ['arrière-grand-père', 'arrière-grand-mère'], ['trisaïeul', 'trisaïeule'], ['quadrisaïeul', 'quadrisaïeule']];
        const cous = m => (m === 2 ? ['cousin germain', 'cousine germaine'] : m === 3 ? ['cousin issu de germain', 'cousine issue de germain'] : m === 4 ? ['cousin issu d’issu de germain', 'cousine issue d’issu de germain'] : null);
        const tr = (a, v) => [i18n(a[0], v), i18n(a[1], v)];
        if (!i && !j) return tr(['l’ancêtre commun', 'l’ancêtre commune']);
        if (!i) return j < desc.length ? tr(desc[j]) : tr(['descendant à la {n}e génération', 'descendante à la {n}e génération'], {n: j});
        if (!j) return i < ascn.length ? tr(ascn[i]) : tr(['ancêtre à la {n}e génération', 'ancêtre à la {n}e génération'], {n: i});
        if (i === 1) return j === 1 ? tr(['frère', 'sœur']) : j === 2 ? tr(['neveu', 'nièce']) : j === 3 ? tr(['petit-neveu', 'petite-nièce']) : j === 4 ? tr(['arrière-petit-neveu', 'arrière-petite-nièce']) : tr(['descendant d’un frère ou d’une sœur', 'descendante d’un frère ou d’une sœur']);
        if (j === 1) return i === 2 ? tr(['oncle', 'tante']) : i === 3 ? tr(['grand-oncle', 'grand-tante']) : i === 4 ? tr(['arrière-grand-oncle', 'arrière-grand-tante']) : tr(['frère ou sœur d’un ancêtre', 'frère ou sœur d’un ancêtre']);
        // en français on compte comme l'Église (issus d'issus de germains = 4e degré) ; les autres langues partent des cousins germains (« Cousin 4. Grades » = fourth cousin)
        const m = Math.min(i, j), d = Math.abs(i - j), cn = {n: (window.LCNDA_I18N?.lang || 'fr') === 'fr' ? m : m - 1}, base = cous(m) ? tr(cous(m)) : tr(['cousin au {n}e degré', 'cousine au {n}e degré'], cn);
        if (!d) return base;
        if (i === 2 && j === 3) return tr(['petit-cousin (enfant de cousin germain)', 'petite-cousine (enfant de cousin germain)']);
        if (i === 3 && j === 2) return tr(['oncle à la mode de Bretagne', 'tante à la mode de Bretagne']);
        if (j > i) return [0, 1].map(k => i18n(['enfant de {x}', 'petit-enfant de {x}', 'arrière-petit-enfant de {x}'][Math.min(d, 3) - 1], {x: tr(cous(m) || ['cousin au {n}e degré', 'cousine au {n}e degré'], cn)[0]}));
        return [0, 1].map(k => base[k] + ' ' + i18n(['d’un parent', 'd’un grand-parent', 'd’un arrière-grand-parent'][Math.min(d, 3) - 1]));
    }
    function kincanon(spec, W, fs) {
        const o = spec.o || {}, g = clamp(Math.round(n0(o.gens, 5)), 3, 7), sx = o.sex === 'f' ? 1 : 0, deg = o.deg || 'civil';
        const names = new Map(); rowsOf(spec, 'names', 400).forEach(r => { const i = Math.round(num(r.row)), j = Math.round(num(r.col)), n = str(r.name, 80); if (i >= 0 && j >= 0 && n) names.set(i + ',' + j, n); });
        const hl = String(o.hl || '').match(/^\s*(\d+)\s*[,;x×]\s*(\d+)\s*$/), head = fs * 2.2, cw = (W - head) / (g + 1), f = clamp(cw * .115, 6.5, fs * .86), ch = Math.max(cw * .62, f * 5.4);
        let svg = T(head + (W - head) / 2, fs * .6, i18n('B : générations depuis l’ancêtre commun →'), {size: fs * .78, weight: 700, fill: MUTED});
        svg += T(fs * .6, fs * 1.6 + head / 2 + (g + 1) * ch / 2, i18n('A : générations depuis l’ancêtre commun →'), {size: fs * .78, weight: 700, fill: MUTED, rotate: 90});
        const top = fs * 1.4;
        for (let j = 0; j <= g; j++) svg += `<rect x="${r1(head + j * cw)}" y="${r1(top)}" width="${r1(cw)}" height="${r1(head * .6)}" fill="#e6e9ef" stroke="${INK}" stroke-width=".8"/>` + T(head + j * cw + cw / 2, top + head * .3, String(j), {size: fs * .9, weight: 800});
        const y0 = top + head * .6;
        for (let i = 0; i <= g; i++) {
            svg += `<rect x="${r1(fs * 1.2)}" y="${r1(y0 + i * ch)}" width="${r1(head - fs * 1.2)}" height="${r1(ch)}" fill="#e6e9ef" stroke="${INK}" stroke-width=".8"/>` + T(fs * 1.2 + (head - fs * 1.2) / 2, y0 + i * ch + ch / 2, String(i), {size: fs * .9, weight: 800});
            for (let j = 0; j <= g; j++) { const t = kinTerm(i, j)[sx], x = head + j * cw, y = y0 + i * ch, isHl = hl && +hl[1] === i && +hl[2] === j;
                const fill = !i || !j ? '#fde9b8' : i === j ? '#d6e6fb' : Math.abs(i - j) === 1 ? '#dff1d9' : '#ffffff';
                svg += `<g data-l17-kin="${i},${j}">${tip(`${i} × ${j} : ${t}`)}<rect x="${r1(x)}" y="${r1(y)}" width="${r1(cw)}" height="${r1(ch)}" fill="${isHl ? '#ffd166' : fill}" stroke="${INK}" stroke-width="${isHl ? 2.4 : .6}"/>`;
                const nm = names.get(i + ',' + j), L = wrap(t, cw - f * .8, f, nm ? 3 : 4);
                svg += lines(x + cw / 2, y + ch / 2 - (nm ? f * .7 : 0), L, f, {weight: i === j && i ? 700 : 400});
                if (nm) svg += T(x + cw / 2, y + ch - f * .9, cut(nm, cw - f * .6, f * .85), {size: f * .85, italic: true, fill: '#1f4e8c'});
                if (deg !== 'none' && (i || j)) { const civ = i + j, can = Math.max(i, j), dt = deg === 'canon' ? `c${can}` : deg === 'both' ? `${civ} · c${can}` : String(civ); svg += T(x + cw - f * .35, y + f * .7, dt, {size: f * .72, anchor: 'end', fill: MUTED}); }
                svg += '</g>'; }
        }
        const H = y0 + (g + 1) * ch, leg = deg === 'none' ? '' : deg === 'canon' ? i18n('Petit chiffre : le degré canonique (c, le plus grand des deux nombres).') : deg === 'both' ? i18n('Petits chiffres : le degré civil (on compte les générations en remontant puis en descendant) et le degré canonique (c).') : i18n('Petit chiffre : le degré civil (on compte les générations en remontant à l’ancêtre commun puis en redescendant).');
        return {h: H + (leg ? fs * 1.8 : fs * .4), svg: svg + (leg ? T(0, H + fs, leg, {size: fs * .72, fill: MUTED, anchor: 'start'}) : ''), legend: [], desc: i18n('Tableau des parentés sur {g} générations.', {g})};
    }
    const sampleCanon = () => ({o: {title: i18n('Qui est quoi pour qui ? Le tableau des parentés'), gens: 5, sex: 'm', deg: 'civil', hl: '3,3'}, names: [{row: '2', col: '2', name: 'Pierre LACOMBE'}, {row: '3', col: '3', name: 'Anne DURAND'}, {row: '1', col: '2', name: 'Louise MAZAUD'}, {row: '3', col: '2', name: 'Antoine VALOMBRE'}]});
    async function canonFrom(spec) {
        const D = await base(), root = rootOf(D), g = clamp(Math.round(n0(spec.o?.gens, 5)), 3, 7), {anc, desc} = relatives(D, root, g), cells = new Map(), add = (i, j, q) => { const k = i + ',' + j; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(D.nameOf(q)); };
        for (let j = 1; j <= g; j++) desc(root.id, j).forEach(id => { const q = D.byId.get(id); if (q) add(0, j, q); });
        for (let i = 1; i <= g; i++) (anc[i] || []).forEach(a => { add(i, 0, a.p); for (let j = 1; j <= g; j++) (D.kids.get(a.p.id) || []).filter(k => k !== a.via).forEach(k => desc(k, j - 1).forEach(id => { const q = D.byId.get(id); if (q) add(i, j, q); })); });
        if (!cells.size) throw new Error(i18n('Aucun parent trouvé autour de la personne de départ.'));
        const names = [...cells.entries()].map(([k, l]) => { const [row, col] = k.split(','); const shown = [...new Set(l)]; return {row, col, name: shown.length > 2 ? `${shown.slice(0, 2).join(', ')} +${shown.length - 2}` : shown.join(', ')}; });
        return {...spec, names, o: {...(spec.o || {}), title: i18n('Les parents de {name}, case par case', {name: D.nameOf(root)}), gens: g}};
    }

    /* ═════════ ⏸ Frise à deux étages ═════════ */
    const SORTS = [['n', /^(n|nai|bap|birt)/, '#4e79a7', 'Naissance'], ['m', /^(m|mar|marr|uni)/, '#e15759', 'Mariage'], ['d', /^(d|dec|déc|sep|sép|deat|buri|mort)/, '#1d1d1f', 'Décès'], ['a', /./, '#f28e2b', 'Autre']];
    const sortOf = v => (SORTS.find(([, rx]) => rx.test(fold(v))) || SORTS[3]);
    function shape(k, x, y, s, c) { if (k === 'n') return `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(s)}" fill="${c}" stroke="${INK}" stroke-width=".7"/>`; if (k === 'm') return `<path d="M${r1(x)},${r1(y - s * 1.2)}L${r1(x + s * 1.2)},${r1(y)}L${r1(x)},${r1(y + s * 1.2)}L${r1(x - s * 1.2)},${r1(y)}Z" fill="${c}" stroke="${INK}" stroke-width=".7"/>`;
        if (k === 'd') return `<rect x="${r1(x - s)}" y="${r1(y - s)}" width="${r1(2 * s)}" height="${r1(2 * s)}" fill="${c}" stroke="${INK}" stroke-width=".7"/>`; return `<path d="M${r1(x)},${r1(y - s * 1.1)}L${r1(x + s * 1.1)},${r1(y + s)}L${r1(x - s * 1.1)},${r1(y + s)}Z" fill="${c}" stroke="${INK}" stroke-width=".7"/>`; }
    function twotier(spec, W, fs) {
        const o = spec.o || {}, ev = rowsOf(spec, 'events', 400).map((r, i) => ({i, y: yearOf(r.date), label: str(r.label, 70), s: sortOf(r.sort)})).filter(e => e.y !== null).sort((a, b) => a.y - b.y);
        const se = rowsOf(spec, 'series', 2000).map(r => ({y: yearOf(r.year), v: num(r.value)})).filter(p => p.y !== null && Number.isFinite(p.v)).sort((a, b) => a.y - b.y);
        if (!ev.length && !se.length) return empty(W, fs, 'Ajoute des événements de la famille (en haut) et une série de chiffres par année (en bas).');
        const fy = yearOf(o.from), ty = yearOf(o.to), all = [...ev.map(e => e.y), ...se.map(p => p.y)], a = fy !== null ? fy : Math.floor(Math.min(...all)), b = ty !== null ? ty : Math.ceil(Math.max(...all)) + (Math.max(...all) === Math.min(...all) ? 1 : 0);
        const lab = fs * 3.2, Wp = W - lab - fs, x = y => lab + (y - a) / ((b - a) || 1) * Wp, E = ev.filter(e => e.y >= a && e.y <= b), P = se.filter(p => p.y >= a && p.y <= b);
        const topH = fs * 9, midY = topH, botH = clamp(W * .3, 120, 300), y1 = midY + fs * 1.6, y2 = y1 + botH;
        let svg = `<rect x="${r1(lab)}" y="0" width="${r1(Wp)}" height="${r1(topH - fs * .4)}" fill="#f6f7f9" stroke="${LINE}"/>` + T(lab + fs * .4, fs * .8, str(o.topLabel, 60) || i18n('La famille'), {anchor: 'start', size: fs * .8, weight: 800, fill: MUTED});
        const lv = []; E.forEach(e => { const xx = x(e.y), f = fs * .74, txt = `${yearWord(e.y)} ${e.label}`, w = Math.min(textW(txt, f), W * .34); let row = 0; while (lv.some(q => q.row === row && Math.abs(q.x - xx) < (q.w + w) / 2 + fs * .4) && row < 3) row++; lv.push({x: xx, w, row});
            const ty2 = topH - fs * 1.4 - row * fs * 1.6; if (o.guides !== false) svg += `<line x1="${r1(xx)}" y1="${r1(ty2)}" x2="${r1(xx)}" y2="${r1(y2)}" stroke="${e.s[2]}" stroke-opacity=".35" stroke-dasharray="3 3"/>`;
            svg += `<g data-l17-ev="${e.i}">${tip(txt)}${shape(e.s[0], xx, ty2, fs * .38, e.s[2])}${T(clamp(xx + fs * .6, 0, W - w), ty2, cut(txt, W * .34, f), {anchor: 'start', size: f})}</g>`; });
        svg += T(lab + fs * .4, y1 - fs * .5, str(o.seriesName, 80) || i18n('Les chiffres'), {anchor: 'start', size: fs * .8, weight: 800, fill: MUTED});
        if (P.length) {
            const vs = P.map(p => p.v), tk = ticks(Math.min(0, ...vs) < 0 || o.zero ? Math.min(0, ...vs) : Math.min(...vs), Math.max(...vs), 4), Y = v => y2 - (v - tk.lo) / ((tk.hi - tk.lo) || 1) * botH, unit = str(o.unit, 16);
            tk.ticks.forEach(t => { svg += `<line x1="${r1(lab)}" y1="${r1(Y(t))}" x2="${r1(lab + Wp)}" y2="${r1(Y(t))}" stroke="${LINE}" stroke-width=".5"/>` + T(lab - fs * .3, Y(t), fmtV(t), {anchor: 'end', size: fs * .7, fill: MUTED}); });
            const c = color(o.seriesColor, '#c0392b'), c2 = color(o.seriesColor2, '#4e79a7'), zero = tk.lo < 0 && tk.hi > 0 ? 0 : tk.lo;
            if ((o.chart || 'bars') === 'bars') { const bw = Math.max(1, Wp / Math.max(1, b - a + 1) * .8); P.forEach(p => { const yA = Y(Math.max(p.v, zero)), yB = Y(Math.min(p.v, zero)); svg += `<rect x="${r1(x(p.y) - bw / 2)}" y="${r1(yA)}" width="${r1(bw)}" height="${r1(Math.max(.5, yB - yA))}" fill="${p.v >= zero ? c : c2}">${tip(`${yearWord(p.y)} : ${fmtV(p.v)}${unit ? ' ' + unit : ''}`)}</rect>`; }); }
            else svg += `<polyline points="${P.map(p => `${r1(x(p.y))},${r1(Y(p.v))}`).join(' ')}" fill="none" stroke="${c}" stroke-width="1.8"/>`;
            if (o.mean !== false) { const mean = vs.reduce((s, v) => s + v, 0) / vs.length; svg += `<line x1="${r1(lab)}" y1="${r1(Y(mean))}" x2="${r1(lab + Wp)}" y2="${r1(Y(mean))}" stroke="${INK}" stroke-dasharray="6 4" stroke-width="1"/>` + T(lab + Wp, Y(mean) - fs * .55, i18n('moyenne : {v}', {v: fmtV(mean) + (unit ? ' ' + unit : '')}), {anchor: 'end', size: fs * .7, fill: INK}); }
            if (o.extremes !== false) [...P].sort((p, q) => q.v - p.v).slice(0, 2).concat([...P].sort((p, q) => p.v - q.v).slice(0, 2)).forEach(p => { svg += T(x(p.y), Y(p.v) + (p.v >= zero ? -fs * .55 : fs * .55), yearWord(p.y), {size: fs * .65, weight: 700, fill: MUTED}); });
            svg += `<rect x="${r1(lab)}" y="${r1(y1)}" width="${r1(Wp)}" height="${r1(botH)}" fill="none" stroke="${INK}" stroke-width=".8"/>`;
        } else svg += T(lab + Wp / 2, y1 + botH / 2, i18n('Pas de chiffres sur ces années.'), {fill: '#888888', size: fs * .85});
        svg += yearAxis(a, b, x, y2 + fs * .2, fs, 10);
        const src = str(o.dataSource, 200); if (src) svg += T(0, y2 + fs * 2.4, src, {anchor: 'start', size: fs * .68, fill: MUTED, italic: true});
        const used = [...new Map(E.map(e => [e.s[0], e.s])).values()];
        return {h: y2 + fs * (src ? 3 : 1.9), svg, legend: legendOf(used.map(s => [i18n(s[3]), s[2]])), desc: i18n('Frise à deux étages : {n} événements, {m} années de chiffres.', {n: E.length, m: P.length})};
    }
    const sampleTwo = () => { const r = rnd('climat'), series = []; for (let y = 1780; y <= 1840; y++) series.push({year: String(y), value: String(r2((r() - .5) * 1.6 + (y === 1816 ? -1.9 : y === 1795 ? -1.4 : y === 1811 ? 1.1 : 0)))});
        return {o: {title: i18n('La famille MAZAUD et les hivers rigoureux'), seriesName: i18n('Écart de température à la moyenne (exemple inventé)'), unit: '°C', chart: 'bars', topLabel: i18n('La famille')},
            events: [['1782', 'Naissance de Jean MAZAUD', 'n'], ['1789', 'Naissance d’Anne LACOMBE', 'n'], ['1808', 'Mariage Jean et Anne', 'm'], ['1809', 'Naissance de Pierre', 'n'], ['1812', 'Naissance de Marie', 'n'], ['1817', 'Décès de Marie (2 ans)', 'd'], ['1820', 'Départ pour Lyon', 'a'], ['1834', 'Décès de Jean', 'd']].map(([date, label, sort]) => ({date, label: i18n(label), sort})), series}; };
    const getJson = async url => { const r = await fetch(url); if (!r.ok) throw new Error(i18n('Données absentes de l’app.')); return r.json(); };
    async function familyEvents(D, root, gens = 4) {
        const S = sosaOf(D, root, gens), out = [], seen = new Set();
        S.forEach(p => { if (D.isLiving(p)) return; const n = D.nameOf(p); if (Number.isFinite(p.by)) out.push({date: String(p.by), label: i18n('Naissance de {name}', {name: n}), sort: 'n'}); if (Number.isFinite(p.dy)) out.push({date: String(p.dy), label: i18n('Décès de {name}', {name: n}), sort: 'd'}); });
        D.couples.forEach(c => { const a = D.byId.get(c[0]), b = D.byId.get(c[1]); if (!a || !b || ![...S.values()].includes(a) || seen.has(c[0] + ':' + c[1])) return; seen.add(c[0] + ':' + c[1]); if (D.isLiving(a) || D.isLiving(b)) return; out.push({date: String(c[2]), label: i18n('Mariage de {a} et {b}', {a: String(a.f || '').split(' ')[0], b: String(b.f || '').split(' ')[0]}), sort: 'm'}); });
        return out.sort((x, y) => Number(x.date) - Number(y.date));
    }
    async function twoFrom(spec, key) {
        const D = await base(), root = rootOf(D), events = await familyEvents(D, root, 4); if (!events.length) throw new Error(i18n('Aucun événement daté chez tes ancêtres.'));
        const ys = events.map(e => Number(e.date)), a = Math.min(...ys) - 10, b = Math.max(...ys) + 10, [kind, id] = key.split(':');
        let series = [], o = {};
        if (kind === 'clim') { const J = await getJson('assets/data/tq-climat.json'), S = J?.series?.[id]; if (!S) throw new Error(i18n('Données absentes de l’app.'));
            S.v.forEach((v, i) => { const y = S.y0 + i; if (y >= a && y <= b && Number.isFinite(v)) series.push({year: String(y), value: String(v)}); });
            o = {seriesName: i18n(S.abs ? 'Température moyenne de l’année — {where}' : 'Écart de température à la moyenne 1951-1980 — {where}', {where: S.n}), unit: '°C', chart: 'bars', dataSource: i18n(S.abs ? 'Source : HadCET (Met Office), série de l’Angleterre centrale.' : 'Source : Berkeley Earth, températures par pays.')}; }
        else { const P = await getJson('assets/data/prix-europe.json'), c = P?.c?.[id], g = c?.g?.ble; if (!g) throw new Error(i18n('Données absentes de l’app.'));
            g.forEach(([y, v]) => { if (y >= a && y <= b) series.push({year: String(y), value: String(v)}); }); o = {seriesName: i18n('Prix du blé à {city} (grammes d’argent le litre)', {city: c.n}), unit: 'g', chart: 'line', dataSource: i18n('Source : Allen-Unger Global Commodity Prices (IISG, CC BY-SA 4.0).')}; }
        if (!series.length) throw new Error(i18n('Pas de chiffres sur les années de ta famille ({a}-{b}).', {a, b}));
        return {...spec, events, series, o: {...(spec.o || {}), ...o, title: i18n('La famille de {name} et son époque', {name: D.nameOf(root)}), topLabel: i18n('La famille')}};
    }

    /* ═════════ 🌿 Dendrogramme des noms ═════════ */
    const lev = (a, b) => { if (a === b) return 0; const m = a.length, n = b.length; if (!m || !n) return Math.max(m, n); let prev = Array.from({length: n + 1}, (_, j) => j); for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; } return prev[n]; };
    /** une clé « qui sonne pareil » (français) : eau, au, o → o ; ph → f ; qu, c dur → k ; lettres doubles ; finales muettes */
    const sound = s => fold(s).replace(/[^a-z]/g, '').replace(/ph/g, 'f').replace(/qu|c(?=[aou])|ck/g, 'k').replace(/eau|au|ô/g, 'o').replace(/ai|ei/g, 'e').replace(/y/g, 'i').replace(/h/g, '').replace(/(.)\1+/g, '$1').replace(/(e|s|x|t|d|z)+$/, '') || fold(s);
    const nameDist = (a, b) => { const x = fold(a).replace(/[^a-z]/g, ''), y = fold(b).replace(/[^a-z]/g, ''), p = sound(a), q = sound(b); return .5 * lev(x, y) / Math.max(1, x.length, y.length) + .5 * lev(p, q) / Math.max(1, p.length, q.length); };
    /** regroupement par moyenne des distances : l'arbre {l, r, d} et l'ordre des feuilles */
    function cluster(items) {
        let nodes = items.map((it, i) => ({i, leaf: it, d: 0, members: [i]})); const D = items.map(a => items.map(b => nameDist(a.name, b.name)));
        const dist = (A0, B0) => { let s = 0; A0.members.forEach(i => B0.members.forEach(j => { s += D[i][j]; })); return s / (A0.members.length * B0.members.length); };
        while (nodes.length > 1) { let best = [0, 1, Infinity]; for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) { const d = dist(nodes[i], nodes[j]); if (d < best[2]) best = [i, j, d]; }
            const [i, j, d] = best, n = {l: nodes[i], r: nodes[j], d, members: [...nodes[i].members, ...nodes[j].members]}; nodes = nodes.filter((_, k) => k !== i && k !== j); nodes.push(n); }
        return nodes[0];
    }
    function namedendro(spec, W, fs) {
        const o = spec.o || {}, seen = new Set(), items = rowsOf(spec, 'rows', 120).map(r => ({name: str(r.name, 50), n: num(r.count)})).filter(x => x.name && !seen.has(fold(x.name)) && seen.add(fold(x.name)));
        if (items.length < 2) return empty(W, fs, 'Ajoute au moins deux noms (et combien de fois chacun est porté).');
        const root = cluster(items), order = [], walk = n => { if (n.leaf) order.push(n); else { walk(n.l); walk(n.r); } }; walk(root);
        const lab = clamp(Math.max(...items.map(x => textW(x.name + (Number.isFinite(x.n) ? ` (${fmt(x.n, 0)})` : ''), fs * .85))) + fs, W * .2, W * .45), rowH = clamp(fs * 1.7, 12, 30), Wp = W - lab - fs * 1.5, top = fs * .6;
        const dMax = Math.max(.05, root.d), X = d => lab + d / dMax * Wp, cutD = clamp(n0(o.cut, 35), 0, 100) / 100 * dMax;
        const groups = []; const grp = n => { if (n.leaf || n.d <= cutD) { groups.push(n.members); return; } grp(n.l); grp(n.r); }; grp(root);
        const gOf = new Map(); groups.forEach((g, k) => g.forEach(i => gOf.set(i, k)));
        const yOf = new Map(order.map((n, k) => [n.i, top + k * rowH + rowH / 2]));
        let svg = '';
        const draw = n => { if (n.leaf) return [X(0), yOf.get(n.i)]; const [x1, y1] = draw(n.l), [x2, y2] = draw(n.r), xm = X(n.d), same = gOf.get(n.l.members[0]) === gOf.get(n.r.members[0]) && n.d <= cutD + 1e-9, c = same ? pick(spec, gOf.get(n.members[0]), '') : '#7a828c';
            svg += `<path d="M${r1(x1)},${r1(y1)}H${r1(xm)}V${r1(y2)}H${r1(x2)}" fill="none" stroke="${c}" stroke-width="${same ? 2.2 : 1.2}"/>`; return [xm, (y1 + y2) / 2]; };
        const [rx, ry] = draw(root); svg += `<line x1="${r1(rx)}" y1="${r1(ry)}" x2="${r1(rx + fs)}" y2="${r1(ry)}" stroke="#7a828c" stroke-width="1.2"/>`;
        order.forEach(n => { const g = gOf.get(n.i), multi = groups[g].length > 1, c = multi ? pick(spec, g, '') : INK; svg += `<g data-l17-name="${esc(n.leaf.name)}">${T(lab - fs * .4, yOf.get(n.i), n.leaf.name + (Number.isFinite(n.leaf.n) ? ` (${fmt(n.leaf.n, 0)})` : ''), {anchor: 'end', size: fs * .85, weight: multi ? 700 : 400, fill: c})}</g>`; });
        const H = top + order.length * rowH;
        svg += `<line x1="${r1(X(cutD))}" y1="0" x2="${r1(X(cutD))}" y2="${r1(H)}" stroke="#e15759" stroke-dasharray="5 4"/>` + T(X(cutD) + fs * .3, H + fs * .7, i18n('seuil : noms regroupés'), {anchor: 'start', size: fs * .7, fill: '#e15759'});
        svg += `<line x1="${r1(lab)}" y1="${r1(H + fs * .2)}" x2="${r1(lab + Wp)}" y2="${r1(H + fs * .2)}" stroke="${INK}"/>` + T(lab, H + fs * 1.6, i18n('pareils'), {anchor: 'start', size: fs * .72, fill: MUTED}) + T(lab + Wp, H + fs * 1.6, i18n('très différents'), {anchor: 'end', size: fs * .72, fill: MUTED});
        const n = groups.filter(g => g.length > 1).length;
        return {h: H + fs * 2.4, svg, legend: [], desc: i18n('Dendrogramme : {n} noms, {g} groupes de noms proches.', {n: items.length, g: n})};
    }
    const sampleNames = () => ({o: {title: i18n('Les noms qui se ressemblent'), cut: 35}, rows: [['MAZAUD', 41], ['MAZAU', 6], ['MAZEAUD', 9], ['MAZAULT', 3], ['LACOMBE', 33], ['LACOUMBE', 4], ['LACOMBES', 2], ['DURAND', 27], ['DURANT', 8], ['DURANDE', 2], ['VALOMBRE', 19], ['VALLOMBRE', 5], ['VALOMBRES', 1]].map(([name, count]) => ({name, count: String(count)}))});
    async function namesFrom(spec) {
        const D = await base(), m = new Map(); D.people.forEach(p => { if (D.isLiving(p)) return; const s = String(p.l || '').trim().toUpperCase(); if (s.length > 1) m.set(s, (m.get(s) || 0) + 1); });
        const rows = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([name, count]) => ({name, count: String(count)})); if (rows.length < 2) throw new Error(i18n('Pas assez de noms de famille dans ta base.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les noms de ma base qui se ressemblent')}};
    }

    /* ═════════ 🗓 Matrice jour × mois ═════════ */
    const MONTHS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const MDAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const MKEYS = [['janv', 'jan'], ['fev', 'feb'], ['mars', 'mar'], ['avr', 'apr'], ['mai', 'may'], ['juin', 'jun'], ['juil', 'jul'], ['aout', 'aug'], ['sept', 'sep'], ['oct'], ['nov'], ['dec']];
    /** « 1850-03-12 », « 12/03/1850 », « 12 mars 1850 », « 12 MAR 1850 » → [jour, mois] (ou null) */
    const dayMonth = t => { const s = fold(t); let m;
        if ((m = s.match(/^\d{3,4}-(\d{1,2})-(\d{1,2})/))) return [+m[2], +m[1]];
        if ((m = s.match(/^(\d{1,2})[/.](\d{1,2})[/.]\d{3,4}/))) return [+m[1], +m[2]];
        if ((m = s.match(/(?:^|\D)(\d{1,2})(?:er)?\s+([a-z]+)\.?\s+\d{3,4}/))) { const k = MKEYS.findIndex(a => a.some(x => m[2].startsWith(x))); if (k >= 0) return [+m[1], k + 1]; }
        return null; };
    function daymonth(spec, W, fs) {
        const o = spec.o || {}, g = Array.from({length: 12}, () => new Array(31).fill(0));
        rowsOf(spec, 'rows', 400).forEach(r => { const d = Math.round(num(r.day)), m = Math.round(num(r.month)), v = num(r.value); if (d >= 1 && d <= 31 && m >= 1 && m <= 12 && Number.isFinite(v) && d <= MDAYS[m - 1]) g[m - 1][d - 1] += Math.max(0, v); });
        const tot = g.flat().reduce((a, b) => a + b, 0); if (!tot) return empty(W, fs, 'Ajoute des jours : le jour (1 à 31), le mois (1 à 12) et le nombre.');
        const max = Math.max(...g.flat()), lab = clamp(textW('septembre', fs * .8) + fs * .6, W * .1, fs * 6.4), right = fs * 3.2, cs = (W - lab - right) / 31, ch = clamp(cs * 1.05, 9, fs * 2.6), c = color(o.color, '#c0392b'), showN = o.numbers !== false && cs >= fs * 1.25;
        let svg = '';
        for (let d = 1; d <= 31; d++) if (d === 1 || d % 5 === 0 || cs > fs * 1.2) svg += T(lab + (d - .5) * cs, fs * .6, String(d), {size: clamp(cs * .55, 6, fs * .75), fill: MUTED});
        const top = fs * 1.3, mTot = g.map(r => r.reduce((a, b) => a + b, 0)), mMax = Math.max(1, ...mTot);
        g.forEach((row, m) => { const y = top + m * ch; svg += T(lab - fs * .35, y + ch / 2, i18n(MONTHS_FR[m]), {anchor: 'end', size: clamp(ch * .62, 6.5, fs * .8)});
            row.forEach((v, d) => { const x = lab + d * cs; if (d + 1 > MDAYS[m]) { svg += `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(cs)}" height="${r1(ch)}" fill="#eceef1"/>`; return; }
                const t = max ? v / max : 0, fill = v ? mix('#ffffff', c, .12 + .88 * t) : '#ffffff', isMax = v === max && v > 0;
                svg += `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(cs)}" height="${r1(ch)}" fill="${fill}" stroke="${isMax ? INK : '#d5d9df'}" stroke-width="${isMax ? 1.6 : .5}">${tip(`${d + 1} ${i18n(MONTHS_FR[m])} : ${fmt(v, 0)}`)}</rect>`;
                if (showN && v) svg += T(x + cs / 2, y + ch / 2, fmt(v, 0), {size: clamp(Math.min(cs, ch) * .45, 6, fs * .7), fill: t > .55 ? '#ffffff' : INK}); });
            svg += `<rect x="${r1(W - right + fs * .3)}" y="${r1(y + ch * .15)}" width="${r1((right - fs * .4) * mTot[m] / mMax)}" height="${r1(ch * .7)}" fill="${c}" fill-opacity=".6"/>` + T(W - fs * .1, y + ch / 2, fmt(mTot[m], 0), {anchor: 'end', size: clamp(ch * .5, 6, fs * .7), fill: INK}); });
        const H = top + 12 * ch, what = str(o.what, 40) || i18n('naissances');
        const best = g.flatMap((r, m) => r.map((v, d) => [v, d + 1, m])).sort((p, q) => q[0] - p[0])[0];
        svg += T(0, H + fs, i18n('{n} {what} ; le jour le plus chargé : le {d} {m} ({v}).', {n: fmt(tot, 0), what, d: best[1], m: i18n(MONTHS_FR[best[2]]), v: fmt(best[0], 0)}), {anchor: 'start', size: fs * .78, fill: MUTED});
        return {h: H + fs * 1.6, svg, legend: [], desc: i18n('Matrice jour × mois : {n} {what}.', {n: fmt(tot, 0), what})};
    }
    const sampleDays = () => { const r = rnd('jours'), rows = []; for (let m = 1; m <= 12; m++) for (let d = 1; d <= MDAYS[m - 1]; d++) { const season = 1.4 + Math.cos((m - 3) / 12 * Math.PI * 2) * .8, v = Math.round(season * r() * 3 + (m === 1 && d === 1 ? 4 : 0)); if (v) rows.push({day: String(d), month: String(m), value: String(v)}); }
        return {o: {title: i18n('Les naissances de la famille, jour par jour'), what: i18n('naissances')}, rows}; };
    async function daysFrom(spec, key) {
        const D = await base(), k = key === 'deaths' ? 'dt' : 'bt', g = new Map(); let n = 0;
        D.people.forEach(p => { if (D.isLiving(p)) return; const dm = p[k] ? dayMonth(p[k]) : null; if (!dm || dm[1] < 1 || dm[1] > 12 || dm[0] < 1 || dm[0] > MDAYS[dm[1] - 1]) return; const kk = dm.join('/'); g.set(kk, (g.get(kk) || 0) + 1); n++; });
        if (!n) throw new Error(i18n('Aucune date au jour près dans ta base.'));
        const what = key === 'deaths' ? i18n('décès', {ctx: 'nombre'}) : i18n('naissances');
        return {...spec, rows: [...g.entries()].map(([kk, v]) => { const [day, month] = kk.split('/'); return {day, month, value: String(v)}; }), o: {...(spec.o || {}), title: i18n(key === 'deaths' ? 'Les décès de ma base, jour par jour' : 'Les naissances de ma base, jour par jour'), what}};
    }

    /* ═════════ Le catalogue ═════════ */
    const PALETTE_OPT = C('palette', 'Couleurs', 'select', {choices: [['', 'Vives'], ['pastel', 'Pastel']]});
    const NEW = {
        barrace: {icon: '⏩', label: 'Course de barres animée (classement année après année)', group: 'Évolution', render: barrace, noLegend: true, vector: true, noCrit: true, time: timeBy('rows', 'year'),
            help: 'Un classement qui se refait année après année : les barres grandissent, se dépassent, entrent et sortent (prénoms, noms, lieux de naissance). ▶ sous l’aperçu lance la course ; ⏸ l’arrête.',
            grids: [{key: 'rows', label: 'Les valeurs (un nom, une année, une valeur)', cols: [C('name', 'Nom'), C('year', 'Année'), C('value', 'Valeur', 'number'), C('color', 'Couleur', 'color')]}],
            options: [C('cumul', 'Additionner au fil des années (total depuis le début)', 'check'), C('top', 'Barres montrées', 'range', {min: 3, max: 20, def: 8}), C('scale', 'Échelle', 'select', {choices: [['', 'Suit la plus grande barre'], ['fixed', 'Fixe (la plus grande de toutes les années)']]}), C('unit', 'Unité'), C('at', 'Année montrée à l’arrêt (vide = la dernière)', 'number'), PALETTE_OPT]},
        bubblemove: {icon: '🫧', label: 'Bulles qui bougent dans le temps (deux chiffres et une taille)', group: 'Évolution', render: bubblemove, legend: 'bottom', vector: true, noCrit: true, time: timeBy('rows', 'year'),
            help: 'Chaque bulle (une famille, un village) a deux chiffres (de gauche à droite, de bas en haut) et une taille ; ▶ les fait glisser d’une année à l’autre, avec leur trace. Comme les célèbres graphiques des pays du monde, pour ta famille.',
            grids: [{key: 'rows', label: 'Les bulles (un nom, une année, x, y, taille)', cols: [C('name', 'Nom'), C('year', 'Année'), C('x', 'Chiffre →', 'number'), C('y', 'Chiffre ↑', 'number'), C('size', 'Taille', 'number'), C('group', 'Groupe (couleur)'), C('color', 'Couleur', 'color')]}],
            options: [C('xLabel', 'Nom du chiffre →'), C('yLabel', 'Nom du chiffre ↑'), C('sizeLabel', 'Nom de la taille'), C('logX', 'Échelle logarithmique (→)', 'check'), C('trails', 'Montrer la trace', 'check', {def: true}), C('names', 'Écrire les noms', 'check', {def: true}), C('bubble', 'Taille des bulles', 'range', {min: .3, max: 3, step: .1, def: 1}), C('at', 'Année montrée à l’arrêt (vide = la dernière)', 'number'), PALETTE_OPT]},
        lifeweeks: {icon: '▦', label: 'Ma vie en semaines (ou en mois, en années)', group: 'Frises', render: lifeweeks, legend: 'bottom', vector: true, noCrit: true,
            help: 'Une case par semaine (ou par mois, par année) d’une vie : les cases vécues en gris, les grands moments en couleur (école, service, mariage, enfants, départs). On voit d’un coup d’œil la place de chaque époque.',
            grids: [{key: 'rows', label: 'Les moments (une date, ou un début et une fin)', cols: [C('date', 'Date (début)'), C('end', 'Fin (facultatif)'), C('label', 'Ce qui s’est passé'), C('color', 'Couleur', 'color')]}],
            options: [C('who', 'Qui'), C('birth', 'Né le'), C('end', 'Mort le (vide = aujourd’hui ou l’âge choisi)'), C('unit', 'Une case', 'select', {choices: [['weeks', 'Une semaine'], ['months', 'Un mois'], ['years', 'Une année']], def: 'months'}), C('maxAge', 'Jusqu’à l’âge de', 'range', {min: 20, max: 120, def: 90}), C('livedColor', 'Couleur des cases vécues', 'color', {def: '#9aa4b1'})]},
        liferiver: {icon: '🏞', label: 'Rivière de vie (le foyer qui grandit et rétrécit)', group: 'Frises', render: liferiver, noLegend: true, vector: true, noCrit: true,
            help: 'Une vie comme une rivière : la bande s’élargit à chaque arrivée au foyer (mariage, naissance) et se resserre à chaque départ (enfant qui se marie, décès). Chaque moment est écrit au bord.',
            grids: [{key: 'rows', label: 'Les moments', cols: [C('date', 'Date'), C('change', 'Au foyer (+1, −1…)', 'number'), C('label', 'Ce qui s’est passé')]}],
            options: [C('who', 'Qui'), C('start', 'Personnes au départ', 'number', {def: 1}), C('end', 'Fin (année)'), C('riverColor', 'Couleur de la rivière', 'color', {def: '#4e79a7'})]},
        marey: {icon: '🚆', label: 'Graphique de Marey (trains : distance × heure)', group: 'Frises', render: marey, noLegend: true, vector: true, noCrit: true,
            help: 'Le célèbre horaire graphique : les gares de haut en bas (à leur distance), les heures de gauche à droite, chaque train une ligne oblique — plus elle penche, plus il va vite ; un palier, c’est un arrêt. Pour raconter un voyage d’autrefois, ou voir une ligne téléchargée (🚇).',
            grids: [{key: 'stations', label: 'Les gares (dans l’ordre)', cols: [C('name', 'Gare'), C('km', 'Distance', 'number', {unit: 'km'})]}, {key: 'rows', label: 'Les passages', cols: [C('train', 'Train'), C('station', 'Gare'), C('time', 'Heure (6 h 10 ou 06:10)'), C('color', 'Couleur', 'color')]}],
            options: [C('lineW', 'Épaisseur des lignes', 'range', {min: .5, max: 8, step: .5, def: 2.2}), C('labels', 'Écrire le nom des trains', 'check', {def: true}), C('note', 'Note sous le dessin'), PALETTE_OPT]},
        decotree: {icon: '🌳', label: 'Arbre généalogique décoratif (feuilles et fleurs, affiche)', group: 'Généalogie', render: decotree, noLegend: true, vector: true, noCrit: true,
            help: 'Un arbre à afficher : la personne au pied du tronc, ses ancêtres sur des feuilles et des fleurs, génération après génération (2 à 6). Pour un cadeau, une cousinade, une affiche.',
            grids: [{key: 'rows', label: 'Les ancêtres (numéro Sosa : 1 = la personne, 2 = son père, 3 = sa mère…)', cols: [C('sosa', 'N° Sosa', 'number'), C('name', 'Nom'), C('dates', 'Dates')]}],
            options: [C('banner', 'Texte de la banderole'), C('gens', 'Générations', 'range', {min: 2, max: 6, def: 4}), C('style', 'Les ancêtres sur', 'select', {choices: [['mixed', 'Des feuilles et des fleurs'], ['leaves', 'Des feuilles'], ['flowers', 'Des fleurs']], def: 'mixed'}),
                C('empty', 'Montrer les branches sans ancêtre', 'check', {def: true}), C('trunk', 'Couleur du tronc', 'color', {def: '#7a5232'}), C('leaf', 'Couleur des feuilles', 'color', {def: '#5a9e4b'}), C('flower', 'Couleur des fleurs', 'color', {def: '#e88fb0'}), C('bg', 'Couleur du fond', 'color', {def: '#fbf7ec'})]},
        cousinring: {icon: '◎', label: 'Cercle des cousins (frères, cousins germains, issus de germains…)', group: 'Généalogie', render: cousinring, legend: 'bottom', vector: true, noCrit: true,
            help: 'Moi au centre ; autour, un anneau par degré : frères et sœurs, cousins germains (mêmes grands-parents), issus de germains (mêmes arrière-grands-parents)… Côté père à gauche, côté mère à droite.',
            grids: [{key: 'rows', label: 'Les cousins', cols: [C('degree', 'Degré (0 = frères et sœurs, 1 = germains…)', 'number'), C('name', 'Nom'), C('side', 'Côté (père ou mère)')]}],
            options: [C('center', 'Au centre'), C('maxDeg', 'Anneaux', 'range', {min: 1, max: 5, def: 4}), C('names', 'Noms', 'select', {choices: [['', 'Quand il y a la place'], ['all', 'Tous'], ['none', 'Aucun (des points)']]}), C('pColor', 'Couleur côté père', 'color', {def: '#4e79a7'}), C('mColor', 'Couleur côté mère', 'color', {def: '#e15759'})]},
        kincanon: {icon: '▤', label: 'Tableau des parentés (cousin germain, issu de germain…)', group: 'Généalogie', render: kincanon, noLegend: true, vector: true, noCrit: true,
            help: 'Le tableau classique pour nommer un lien : on compte les générations de A jusqu’à l’ancêtre commun (lignes) et de B jusqu’à lui (colonnes) ; la case donne le nom — cousin germain, issu de germain, oncle à la mode de Bretagne… — et le degré.',
            grids: [{key: 'names', label: 'Des noms dans les cases (facultatif)', cols: [C('row', 'Ligne (A)', 'number'), C('col', 'Colonne (B)', 'number'), C('name', 'Nom')]}],
            options: [C('gens', 'Générations', 'range', {min: 3, max: 7, def: 5}), C('sex', 'Les noms au', 'select', {choices: [['m', 'Masculin'], ['f', 'Féminin']], def: 'm'}), C('deg', 'Degré', 'select', {choices: [['civil', 'Civil (en remontant puis en descendant)'], ['canon', 'Canonique'], ['both', 'Les deux'], ['none', 'Aucun']], def: 'civil'}), C('hl', 'Case à mettre en valeur (ligne,colonne)')]},
        twotier: {icon: '⏸', label: 'Frise à deux étages (la famille et le climat ou les prix)', group: 'Frises', render: twotier, legend: 'bottom', vector: true, noCrit: true,
            help: 'En haut, les naissances, mariages et décès de la famille ; en bas, sur les mêmes années, le climat (températures) ou le prix du blé. Des traits relient chaque événement à son année : un hiver terrible, une disette, un départ.',
            grids: [{key: 'events', label: 'La famille (en haut)', cols: [C('date', 'Date'), C('label', 'Ce qui s’est passé'), C('sort', 'Sorte', 'select', {choices: [['n', '● Naissance'], ['m', '◆ Mariage'], ['d', '■ Décès'], ['a', '▲ Autre']]})]}, {key: 'series', label: 'Les chiffres (en bas)', cols: [C('year', 'Année'), C('value', 'Valeur', 'number')]}],
            options: [C('topLabel', 'Nom du haut'), C('seriesName', 'Nom des chiffres'), C('unit', 'Unité'), C('chart', 'Les chiffres en', 'select', {choices: [['bars', 'Barres'], ['line', 'Courbe']], def: 'bars'}), C('mean', 'Ligne de la moyenne', 'check', {def: true}), C('extremes', 'Écrire les années extrêmes', 'check', {def: true}), C('guides', 'Traits de l’événement vers les chiffres', 'check', {def: true}),
                C('from', 'De (année)'), C('to', 'À (année)'), C('seriesColor', 'Couleur (au-dessus)', 'color', {def: '#c0392b'}), C('seriesColor2', 'Couleur (en dessous de zéro)', 'color', {def: '#4e79a7'}), C('dataSource', 'Source des chiffres')]},
        namedendro: {icon: '🌿', label: 'Dendrogramme des noms qui se ressemblent', group: 'Généalogie', render: namedendro, noLegend: true, vector: true, noCrit: true,
            help: 'Les noms rangés selon leur ressemblance (l’écriture et le son : MAZAUD, MAZEAUD, MAZAU) : les branches se rejoignent d’autant plus tôt qu’ils se ressemblent. Le seuil colore les groupes : peut-être la même famille, écrite autrement.',
            grids: [{key: 'rows', label: 'Les noms', cols: [C('name', 'Nom'), C('count', 'Porté par (nombre)', 'number')]}],
            options: [C('cut', 'Seuil des groupes', 'range', {unit: '%', min: 0, max: 100, step: 5, def: 35}), PALETTE_OPT]},
        daymonth: {icon: '🗓', label: 'Matrice jour × mois (naissances au jour près)', group: 'Frises', render: daymonth, noLegend: true, vector: true, noCrit: true,
            help: 'Un tableau de 12 lignes (les mois) et 31 colonnes (les jours) : chaque case se colore selon le nombre de naissances (ou de décès) ce jour-là, toutes années confondues. Les saisons et les jours de fête se voient.',
            grids: [{key: 'rows', label: 'Les jours', cols: [C('day', 'Jour (1 à 31)', 'number'), C('month', 'Mois (1 à 12)', 'number'), C('value', 'Nombre', 'number')]}],
            options: [C('what', 'Ce qu’on compte'), C('color', 'Couleur', 'color', {def: '#c0392b'}), C('numbers', 'Écrire les nombres (quand il y a la place)', 'check', {def: true})]},
    };
    NEW.barrace.sample = sampleRace; NEW.bubblemove.sample = sampleBubbles; NEW.lifeweeks.sample = sampleWeeks; NEW.liferiver.sample = sampleRiver; NEW.marey.sample = sampleMarey;
    NEW.decotree.sample = sampleDeco; NEW.cousinring.sample = sampleCousins; NEW.kincanon.sample = sampleCanon; NEW.twotier.sample = sampleTwo; NEW.namedendro.sample = sampleNames; NEW.daymonth.sample = sampleDays;
    const APPS = {
        barrace: [['first', '🌳 Les prénoms de ma base, par décennie', raceFrom], ['name', '🌳 Les noms de famille, par décennie', raceFrom], ['place', '🌳 Les lieux de naissance, par décennie', raceFrom]],
        bubblemove: [['tree', '🌳 Mes noms de famille, tous les 20 ans', bubblesFrom]],
        lifeweeks: [['root', '🌳 La personne de départ', weeksFrom], ['fa', '🌳 Son père', weeksFrom], ['mo', '🌳 Sa mère', weeksFrom]],
        liferiver: [['root', '🌳 La personne de départ (mariages, enfants)', riverFrom]],
        marey: [['mtr', '🚇 Les gares d’une ligne téléchargée…', mareyFromMetro]],
        decotree: [['tree', '🌳 Les ancêtres de la personne de départ', decoFrom]],
        cousinring: [['tree', '🌳 Les cousins de la personne de départ', cousinsFrom]],
        kincanon: [['tree', '🌳 Mes parents, case par case', canonFrom]],
        twotier: [['clim:FR', '🌡 Ma famille et les températures (France)', twoFrom], ['clim:BE', '🌡 Ma famille et les températures (Belgique)', twoFrom], ['clim:CH', '🌡 Ma famille et les températures (Suisse)', twoFrom], ['clim:CET', '🌡 Ma famille et les températures (Angleterre, depuis 1659)', twoFrom], ['ble:Paris', '🌾 Ma famille et le prix du blé à Paris', twoFrom], ['ble:Strasbourg', '🌾 Ma famille et le prix du blé à Strasbourg', twoFrom], ['ble:Toulouse', '🌾 Ma famille et le prix du blé à Toulouse', twoFrom]],
        namedendro: [['tree', '🌳 Les noms de famille de ma base', namesFrom]],
        daymonth: [['births', '🌳 Les naissances de ma base', daysFrom], ['deaths', '🌳 Les décès de ma base', daysFrom]],
    };
    Object.entries(NEW).forEach(([k, kind]) => { kind.app = appOf(k, APPS[k] || []); if (!K[k]) K[k] = kind; });

    const H = {eventsOf, couplesOf, i18n, esc, num, n0, color, clamp, r1, r2, fmt, fmtV, axFmt, textW, cut, T, tip, rowsOf, str, C, empty, fold, foldMap, contrast, mix, pal, pick, hashN, rnd, yearOf, clone, NOWY, INK, MUTED, LINE, uid, ticks, yearAxis, wrap, lines, legendOf,
        base, rootOf, sosaOf, km, appOf, timeBy, shownYear, interp, yearWord, sampleAnc, FIRST, SUR, relatives, dayMonth, PALETTE_OPT, getJson};
    ext.diagramLot17 = {H, KINDS: Object.keys(NEW), kinTerm, nameDist, sound, cluster, dayMonth, minutes, interp, raceSeries};
})();
