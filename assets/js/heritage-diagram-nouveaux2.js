/* LCNDA — 📊 Huit diagrammes de plus (ajoutés au catalogue de heritage-diagrams-render.js) :
 *  Ma recherche : 🧱 tes impasses (où l'arbre s'arrête, et pourquoi), 🗂️ types de sources par génération, 📈 ta progression ;
 *  ADN : 🕸️ grappes de correspondances (réseau des correspondances en commun), 📊 répartition des cM partagés ;
 *  Liens (usage « Généalogiste successoral » seulement) : 🌊 flux de la succession, ⚖️ arbre de dévolution ;
 *  Généalogie : 🪪 infographie d'une vie (une affiche A4 en hauteur).
 * Chaque sorte : {icon, label, group, help, render(spec, W, fs) → {h, svg, legend, desc}, grids, options, sample, fromApp}.
 * Données de l'arbre : api.php?action=diagram_nouveaux2 (lib/diagram_nouveaux2.php) ; la succession : le calcul de l'app
 * (heritage-successoral-core.js, onglet ⚖️ Successions) — rien n'est inventé ici. La règle des cM : celle de
 * heritage-diagram-adn-chiffres.js (Shared cM Project). Un clic sur une barre ou une case reliée à des personnes ouvre leur
 * liste (data-dfa-pids : la fenêtre de heritage-diagram-famille.js). Tout texte passe par esc() ; tailles et nombres bornés.
 * Calculs purs exportés (ext.diagramNouveaux2) : essais dans tests/test-diagramme-nouveaux2.js.
 */
(() => {
    'use strict';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender; if (!R?.KINDS) return;
    const K = R.KINDS;
    const A = () => window.LCNDA_APP;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const num = v => (typeof v === 'number' ? (Number.isFinite(v) ? v : 0) : R.num(v));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const r2 = v => Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
    const NF = [0, 1, 2].map(d => new Intl.NumberFormat('fr-FR', {maximumFractionDigits: d}));
    const fmt = (n, d = 1) => NF[clamp(d, 0, 2)].format(Number(n) || 0);
    const color = (c, d) => R.color(c, d);
    const pal = spec => (Array.isArray(spec.o?.colors) && spec.o.colors.length ? spec.o.colors.map(c => color(c, '')).filter(Boolean) : null) || R.PALETTES[spec.o?.palette] || R.PALETTES.vive;
    const pick = (spec, i, c) => { const p = pal(spec); return color(c, p[((i % p.length) + p.length) % p.length]); };
    const textW = (s, fs) => R.textW(s, fs);
    const cut = (s, max, fs) => { s = String(s ?? ''); if (textW(s, fs) <= max) return s; const n = Math.max(2, Math.ceil(max / fs / .27) + 2); if (s.length > n) s = s.slice(0, n); while (s.length > 1 && textW(s + '…', fs) > max) s = s.slice(0, -1); return s.length > 1 ? s + '…' : ''; };
    const T = (x, y, s, {size = 12, anchor = 'start', weight = 400, fill = 'currentColor', baseline = 'middle', op = 0, halo = ''} = {}) =>
        `<text x="${r2(x)}" y="${r2(y)}" font-size="${r2(size)}" text-anchor="${anchor}" dominant-baseline="${baseline}" font-weight="${weight}" fill="${esc(fill)}"${op ? ` fill-opacity="${op}"` : ''}${halo ? ` stroke="${esc(halo)}" stroke-width="3" stroke-linejoin="round" paint-order="stroke"` : ''}>${esc(s)}</text>`;
    const tip = s => `<title>${esc(s)}</title>`;
    const rows = (spec, key = 'rows', max = 5000) => (Array.isArray(spec[key]) ? spec[key] : []).filter(r => r && typeof r === 'object' && !Array.isArray(r)).slice(0, max);
    const str = (v, n = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
    const C = (k, label, type = 'text', extra = {}) => ({k, label, type, ...extra});
    const empty = (W, fs, msg) => { msg = i18n(msg); return {h: 60, svg: T(W / 2, 30, cut(msg, W - 8, fs), {anchor: 'middle', size: fs, fill: '#888888'}), legend: [], desc: msg}; };
    const pidList = v => String(v ?? '').split(',').map(x => Math.floor(Number(x))).filter(x => x > 0 && x < 1e9).slice(0, 400);
    const PIDS = (list, title) => (list.length ? ` data-dfa-pids="${list.join(',')}" data-dfa-t="${esc(title)}" style="cursor:pointer"` : '');
    const PID1 = id => (id > 0 && id < 1e9 ? ` data-dfa-pid="${Math.floor(id)}" style="cursor:pointer"` : '');
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
    const rgb = c => { const m = String(c).match(/^#([0-9a-f]{6})$/i); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : null; };
    const mix = (c1, c2, t) => { const a = rgb(c1), b = rgb(c2); if (!a || !b) return t < .5 ? c1 : c2; return '#' + a.map((v, i) => clamp(Math.round(v + (b[i] - v) * clamp(t, 0, 1)), 0, 255).toString(16).padStart(2, '0')).join(''); };
    const inkOn = c => { const a = rgb(c); if (!a) return '#1d1d1f'; return (a[0] * 299 + a[1] * 587 + a[2] * 114) / 1000 > 150 ? '#1d1d1f' : '#ffffff'; };
    const H_OPT = C('height', 'Hauteur au plus', 'number', {unit: 'px', min: 120, max: 3000});
    const H = (spec, h) => { const m = num(spec.o?.height); return m > 0 ? Math.min(h, Math.max(120, m)) : h; };
    const sentence = (W, fs, y, t) => (t ? T(0, y, cut(t, W, fs * .85), {size: fs * .85, op: .85}) : '');
    /** une phrase sur plusieurs lignes (au plus maxLines) : {svg, h} */
    const para = (W, fs, y, t, maxLines = 3) => { const out = []; let cur = '';
        for (const w of String(t ?? '').split(/\s+/).filter(Boolean)) { const nx = cur ? cur + ' ' + w : w; if (textW(nx, fs * .85) > W && cur) { out.push(cur); cur = w; } else cur = nx; }
        if (cur) out.push(cur); const l = out.slice(0, maxLines); if (out.length > maxLines) l[maxLines - 1] = cut(l[maxLines - 1] + ' …', W, fs * .85);
        return {svg: l.map((x, i) => T(0, y + i * fs * 1.25, cut(x, W, fs * .85), {size: fs * .85, op: .85})).join(''), h: l.length * fs * 1.25}; };
    const yearOf = v => { const m = String(v ?? '').match(/-?\d{3,4}/); return m ? Number(m[0]) : null; };
    const plural = (n, one, many) => i18n(Math.abs(n) >= 2 ? many : one, {n: fmt(n, 0)});
    const HALO = '#ffffff';

    /** l'axe des valeurs à gauche (lignes légères) : {svg, Y} */
    function vAxis(lo, hi, x0, x1, y0, h, fs, {right = false} = {}) {
        const tk = R.ticks(lo, hi, clamp(Math.round(h / 40), 2, 8)), top = Math.max(hi, tk.hi), bot = Math.min(lo, tk.lo);
        const Y = v => y0 + h - (v - bot) / Math.max(1e-9, top - bot) * h; let s = '';
        tk.ticks.forEach(v => { if (v < bot - 1e-9 || v > top + 1e-9) return; const y = Y(v);
            if (!right) s += `<line x1="${r2(x0)}" x2="${r2(x1)}" y1="${r2(y)}" y2="${r2(y)}" stroke="currentColor" stroke-opacity=".12"/>`;
            s += T(right ? x1 + 4 : x0 - 4, y, fmt(v, 1), {size: fs * .74, anchor: right ? 'start' : 'end', op: .75}); });
        return {svg: s, Y};
    }

    /* ═════════ Fractions (parts de succession) ═════════ */
    const UNI = {'1/2': '½', '1/3': '⅓', '2/3': '⅔', '1/4': '¼', '3/4': '¾', '1/5': '⅕', '1/6': '⅙', '5/6': '⅚', '1/8': '⅛', '3/8': '⅜', '5/8': '⅝', '7/8': '⅞'};
    const UNI_BACK = Object.fromEntries(Object.entries(UNI).map(([k, v]) => [v, k]));
    /** « 3/8 », « ⅜ », « 0,375 », « 37,5 % » → nombre (0 si illisible) */
    function frac(v) {
        if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? Math.min(v, 1e9) : 0;
        let s = String(v ?? '').replace(/[\s  ]/g, ''); if (!s) return 0;
        if (UNI_BACK[s]) s = UNI_BACK[s];
        let m = s.match(/^(\d{1,12})\/(\d{1,12})$/); if (m) return Number(m[2]) > 0 ? Number(m[1]) / Number(m[2]) : 0;
        m = s.match(/^(\d+(?:[.,]\d+)?)%$/); if (m) return Number(m[1].replace(',', '.')) / 100;
        m = s.match(/^\d+(?:[.,]\d+)?$/); return m ? Number(s.replace(',', '.')) : 0;
    }
    const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a || 1; };
    /** 0,375 → « ⅜ » ; 3/16 → « 3/16 » ; sinon « 37,5 % » */
    function fracText(x) {
        if (!(x > 0)) return '0';
        if (Math.abs(x - 1) < 1e-9) return '1';
        for (let d = 2; d <= 4096; d++) { const n = Math.round(x * d); if (n > 0 && Math.abs(x - n / d) < 1e-9) { const g = gcd(n, d), k = `${n / g}/${d / g}`; return UNI[k] || k; } }
        return `${fmt(x * 100, 2)} %`;
    }

    /* ═════════ 8 🧱 Tes impasses ═════════ */
    const NONE_R = 'Raison non notée';
    const GEN_WORD = {2: 'parents', 3: 'grands-parents', 4: 'arrière-grands-parents'};
    /** les lignes → par génération : [{gen, parts:[{reason, n, ids}], total, possible}] ; les raisons dans l'ordre (non notée en dernier) */
    function impassesData(spec) {
        const list = rows(spec).map(r => ({gen: Math.round(num(r.gen)), reason: str(r.reason, 90) || NONE_R, n: Math.max(0, Math.round(num(r.n))), ids: pidList(r.ids)})).filter(r => r.gen >= 1 && r.gen <= 40 && r.n > 0);
        const G = new Map(rows(spec, 'gens').map(g => [Math.round(num(g.gen)), {possible: Math.max(0, Math.round(num(g.possible))), found: Math.max(0, Math.round(num(g.found)))}]));
        const reasons = [...new Set(list.map(r => r.reason))].sort((a, b) => (a === NONE_R) - (b === NONE_R));
        const gens = [...new Set(list.map(r => r.gen))].sort((a, b) => a - b).map(gen => {
            const parts = reasons.map(reason => { const l = list.filter(r => r.gen === gen && r.reason === reason); return {reason, n: l.reduce((a, r) => a + r.n, 0), ids: [...new Set(l.flatMap(r => r.ids))]}; }).filter(p => p.n > 0);
            return {gen, parts, total: parts.reduce((a, p) => a + p.n, 0), possible: G.get(gen)?.possible || 0, found: G.get(gen)?.found ?? null};
        });
        const total = gens.reduce((a, g) => a + g.total, 0), noted = gens.reduce((a, g) => a + g.parts.filter(p => p.reason !== NONE_R).reduce((b, p) => b + p.n, 0), 0);
        return {gens, reasons, total, noted};
    }
    function impasses(spec, W, fs) {
        const o = spec.o || {}, D = impassesData(spec);
        if (!D.gens.length) return empty(W, fs, 'Ajoute des lignes : la génération, la raison et le nombre de parents manquants.');
        const cNone = color(o.cNone, '#b8bec7'), cOf = new Map(D.reasons.filter(r => r !== NONE_R).map((r, i) => [r, pick(spec, i)])); cOf.set(NONE_R, cNone);
        const label = g => i18n('Génération {n}', {n: g.gen}) + (GEN_WORD[g.gen] && W >= 520 ? ` · ${i18n(GEN_WORD[g.gen])}` : '');
        const note = g => (g.possible ? i18n('{n} sur {p}', {n: fmt(g.total, 0), p: fmt(g.possible, 0)}) : fmt(g.total, 0));
        const bh = clamp(num(o.barH) || fs * 1.5, 8, 50), gap = Math.max(4, bh * .4), lw = Math.min(W * .36, Math.max(40, ...D.gens.map(g => textW(label(g), fs * .85))) + 8);
        const noteW = Math.max(...D.gens.map(g => textW(note(g), fs * .8))) + 10, pw = Math.max(40, W - lw - noteW);
        const usePossible = o.scale === 'possible' && D.gens.some(g => g.possible);
        const hi = Math.max(1, ...D.gens.map(g => (usePossible ? Math.max(g.possible, g.total) : g.total)));
        let s = '';
        D.gens.forEach((g, i) => {
            const y = i * (bh + gap); let x = lw;
            s += T(lw - 6, y + bh / 2, cut(label(g), lw - 8, fs * .85), {size: fs * .85, anchor: 'end'});
            if (usePossible && g.possible) s += `<rect x="${r2(lw)}" y="${r2(y)}" width="${r2(g.possible / hi * pw)}" height="${r2(bh)}" fill="currentColor" fill-opacity=".06" stroke="currentColor" stroke-opacity=".15"/>`;
            g.parts.forEach(p => {
                const w = p.n / hi * pw, t = i18n(p.n > 1 ? '{reason} : {n} parents manquants en génération {g}' : '{reason} : {n} parent manquant en génération {g}', {reason: i18n(p.reason), n: fmt(p.n, 0), g: g.gen});
                s += `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(Math.max(1, w))}" height="${r2(bh)}" fill="${cOf.get(p.reason)}"${PIDS(p.ids, t)}>${tip(t + (p.ids.length ? ' — ' + i18n('clic : la liste des personnes') : ''))}</rect>`;
                if (o.values !== false && w > textW(fmt(p.n, 0), fs * .72) + 6 && bh >= fs * .9) s += T(x + w / 2, y + bh / 2 + .5, fmt(p.n, 0), {size: fs * .72, anchor: 'middle', fill: inkOn(cOf.get(p.reason))});
                x += w;
            });
            s += T(x + 5, y + bh / 2, note(g), {size: fs * .8, op: .85});
        });
        let h = D.gens.length * (bh + gap);
        const sum = o.summary !== false ? i18n('{n} parents manquants ; {k} avec une raison notée.', {n: fmt(D.total, 0), k: fmt(D.noted, 0)}) : '';
        if (sum) { s += sentence(W, fs, h + fs * .6, sum); h += fs * 1.6; }
        return {h: H(spec, h), svg: s, legend: D.reasons.map(r => ({label: i18n(r), color: cOf.get(r)})), desc: sum || i18n('Tes impasses')};
    }

    /* ═════════ 9 🗂️ Types de sources par génération ═════════ */
    const SRC = [['ec', 'État civil', 'Ét. civil', '#4e79a7'], ['par', 'Registres paroissiaux', 'Paroisses', '#9c755f'], ['not', 'Notaires', 'Notaires', '#b07aa1'],
        ['cens', 'Recensements', 'Recens.', '#59a14f'], ['mil', 'Militaire', 'Militaire', '#e15759'], ['aut', 'Autres', 'Autres', '#7f8896']];
    /** [{gen, found, cells: [{k, n, p, ids}]}] : p = part des ancêtres trouvés de la génération avec au moins une pièce de cette sorte */
    function srcCells(spec) {
        return rows(spec).map(r => {
            const gen = Math.round(num(r.gen)), found = Math.max(0, Math.round(num(r.found)));
            return {gen, found, cells: SRC.map(([k]) => { const n = Math.max(0, Math.round(num(r[k]))); return {k, n, p: found ? Math.min(1, n / found) : 0, ids: pidList(r['i_' + k])}; })};
        }).filter(g => g.gen >= 1 && g.gen <= 40).sort((a, b) => a.gen - b.gen);
    }
    function srcgen(spec, W, fs) {
        const o = spec.o || {}, list = srcCells(spec), only = String(o.only || '');
        const types = SRC.filter(([k]) => !only || only.split(',').includes(k));
        if (!list.length) return empty(W, fs, 'Ajoute des générations : les ancêtres trouvés et, pour chaque sorte, combien ont au moins une source.');
        const lab = g => i18n('Gén. {n}', {n: g.gen}) + ` (${fmt(g.found, 0)})`;
        const lw = Math.min(W * .3, Math.max(...list.map(g => textW(lab(g), fs * .8))) + 8), cw = (W - lw) / types.length;
        const long = types.every(t => textW(i18n(t[1]), fs * .75) <= cw - 4), hh = fs * 2;
        const ch = clamp(num(o.cellH) || fs * 2.5, 16, 70), pct = o.show !== 'count', base = '#f2f4f7';
        let s = '';
        types.forEach(([k, l, sh, c], j) => {
            const x = lw + j * cw + cw / 2, t = long ? i18n(l) : i18n(sh);
            s += `<rect x="${r2(lw + j * cw + 2)}" y="${r2(hh - 5)}" width="${r2(cw - 4)}" height="3" fill="${color(o['c_' + k], c)}"/>` + T(x, hh / 2 - 2, cut(t, cw - 2, fs * .75), {size: fs * .75, anchor: 'middle', weight: 600});
        });
        list.forEach((g, i) => {
            const y = hh + i * (ch + 2);
            s += T(lw - 6, y + ch / 2, cut(lab(g), lw - 8, fs * .8), {size: fs * .8, anchor: 'end'});
            types.forEach(([k, l, , c0], j) => {
                const cell = g.cells.find(x => x.k === k), c = color(o['c_' + k], c0), fill = cell.n ? mix(base, c, .18 + .82 * cell.p) : base, x = lw + j * cw;
                const t = i18n('Génération {g} · {type} : {n} sur {f} ancêtres ({p} %)', {g: g.gen, type: i18n(l), n: fmt(cell.n, 0), f: fmt(g.found, 0), p: fmt(cell.p * 100, 0)});
                s += `<g${PIDS(cell.ids, t)}><rect x="${r2(x + 1)}" y="${r2(y)}" width="${r2(cw - 2)}" height="${r2(ch)}" rx="3" fill="${fill}">${tip(t)}</rect>`;
                const main = pct ? `${fmt(cell.p * 100, 0)} %` : fmt(cell.n, 0), sub = pct ? `(${fmt(cell.n, 0)})` : `${fmt(cell.p * 100, 0)} %`;
                if (textW(main, fs * .8) < cw - 4) {
                    const two = ch >= fs * 2.2 && textW(sub, fs * .66) < cw - 4;
                    s += T(x + cw / 2, y + (two ? ch / 2 - fs * .38 : ch / 2), main, {size: fs * .8, anchor: 'middle', weight: 700, fill: inkOn(fill)});
                    if (two) s += T(x + cw / 2, y + ch / 2 + fs * .5, sub, {size: fs * .66, anchor: 'middle', fill: inkOn(fill), op: .85});
                }
                s += '</g>';
            });
        });
        let h = hh + list.length * (ch + 2);
        const sum = o.summary !== false ? i18n('Chaque case : la part des ancêtres trouvés de la génération qui ont au moins une pièce de cette sorte.') : '';
        if (sum) { const P = para(W, fs, h + fs * .7, sum); s += P.svg; h += P.h + fs * .5; }
        return {h: H(spec, h), svg: s, legend: [], desc: i18n('Types de sources par génération')};
    }

    /* ═════════ 10 📈 Ta progression ═════════ */
    const PROG = [['persons', 'Personnes', '#4e79a7'], ['sources', 'Sources', '#59a14f'], ['events', 'Actes', '#f28e2b'], ['media', 'Médias', '#b07aa1']];
    const monthKey = v => { const t = String(v ?? '').trim(); let m;
        if ((m = t.match(/^(\d{4})-(\d{1,2})/))) return +m[2] >= 1 && +m[2] <= 12 ? `${m[1]}-${String(+m[2]).padStart(2, '0')}` : '';
        if ((m = t.match(/^(\d{1,2})[/.](\d{4})$/))) return +m[1] >= 1 && +m[1] <= 12 ? `${m[2]}-${String(+m[1]).padStart(2, '0')}` : '';
        return ''; };
    const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
    /** {on: séries montrées, list: [{month, v: [par série], tot}], cum: [cumul], total} */
    function progressData(spec) {
        const o = spec.o || {}, on = PROG.filter(([k]) => o['s_' + k] !== false), by = new Map();
        rows(spec).forEach(r => { const m = monthKey(r.month); if (!m) return; const cur = by.get(m) || on.map(() => 0); on.forEach(([k], i) => { cur[i] += Math.max(0, Math.round(num(r[k]))); }); by.set(m, cur); });
        const list = [...by.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([month, v]) => ({month, v, tot: v.reduce((a, b) => a + b, 0)}));
        let acc = Math.max(0, Math.round(num(o.base))); const cum = list.map(r => (acc += r.tot));
        return {on, list, cum, total: acc};
    }
    function progress(spec, W, fs) {
        const o = spec.o || {}, D = progressData(spec);
        if (!D.list.length || !D.on.length) return empty(W, fs, 'Ajoute des mois (2026-03) et ce que tu as ajouté chaque mois.');
        const showCum = o.cumul !== false, rightW = showCum ? Math.max(28, textW(fmt(D.total, 0), fs * .74) + 8) : 6;
        const h = H(spec, clamp(Math.max(180, W * .42), 150, 900)), top = 8, bottom = fs * 2.4;
        const hiBar = Math.max(1, ...D.list.map(r => r.tot)), left = Math.max(26, textW(fmt(hiBar, 0), fs * .74) + 10), pw = W - left - rightW;
        const ax = vAxis(0, hiBar, left, W - rightW, top, h - top - bottom, fs), bw = pw / D.list.length, gw = Math.max(1, bw * .74);
        const colors = D.on.map(([k, , c]) => color(o['c_' + k], c));
        let s = ax.svg;
        D.list.forEach((r, i) => {
            const x = left + i * bw + (bw - gw) / 2; let acc = 0;
            r.v.forEach((v, k) => { if (!v) return; const y1 = ax.Y(acc + v), y0 = ax.Y(acc), t = `${r.month} · ${i18n(D.on[k][1])} : ${fmt(v, 0)}`;
                s += `<rect x="${r2(x)}" y="${r2(y1)}" width="${r2(gw)}" height="${r2(Math.max(0, y0 - y1))}" fill="${colors[k]}">${tip(t)}</rect>`; acc += v; });
        });
        // les mois en bas : chaque janvier (ou tous les N mois s'il y a la place)
        const every = Math.max(1, Math.ceil(textW('janv. 2026', fs * .72) * 1.15 / Math.max(1, bw)));
        D.list.forEach((r, i) => { const [y, m] = r.month.split('-').map(Number); const x = left + i * bw + bw / 2;
            const yStep = Math.max(1, Math.ceil(every / 12));
            if (every > 6 ? m === 1 && y % yStep === 0 : i % every === 0) s += `<line x1="${r2(x)}" x2="${r2(x)}" y1="${r2(h - bottom)}" y2="${r2(h - bottom + 4)}" stroke="currentColor" stroke-opacity=".5"/>` + T(x, h - bottom + fs * .95, every > 6 ? String(y) : `${i18n(MONTHS[m - 1])} ${y}`, {size: fs * .72, anchor: 'middle'}); });
        if (showCum) {
            const tk = R.ticks(0, D.total, clamp(Math.round((h - top - bottom) / 40), 2, 8)), topC = Math.max(D.total, tk.hi) || 1, Yc = v => top + (h - top - bottom) - v / topC * (h - top - bottom);
            tk.ticks.filter(v => v >= 0 && v <= topC).forEach(v => { s += T(W - rightW + 4, Yc(v), fmt(v, 0), {size: fs * .72, op: .7}); });
            const cc = color(o.cCum, '#1d1d1f'), pts = D.cum.map((v, i) => `${r2(left + i * bw + bw / 2)},${r2(Yc(v))}`).join(' ');
            s += `<polyline points="${pts}" fill="none" stroke="${cc}" stroke-width="2.2" stroke-linejoin="round"/>`;
            const last = D.cum.length - 1; s += `<circle cx="${r2(left + last * bw + bw / 2)}" cy="${r2(Yc(D.cum[last]))}" r="${r2(fs * .3)}" fill="${cc}">${tip(i18n('Total cumulé : {n}', {n: fmt(D.cum[last], 0)}))}</circle>`;
        }
        let H2 = h;
        const note = str(o.note, 300);
        if (note) { s += sentence(W, fs, H2 + fs * .5, note); H2 += fs * 1.5; }
        const legend = D.on.map(([, l], k) => ({label: i18n(l), color: colors[k]}));
        if (showCum) legend.push({label: i18n('Total cumulé (à droite)'), color: color(o.cCum, '#1d1d1f'), type: 'line'});
        return {h: H2, svg: s, legend, desc: i18n('Ta progression : {n} ajouts en {m} mois.', {n: fmt(D.list.reduce((a, r) => a + r.tot, 0), 0), m: D.list.length})};
    }

    /* ═════════ 11 🕸️ Grappes de correspondances ADN ═════════ */
    /** les correspondances, leurs liens (dans les deux sens) et leurs grappes : méthode « groups » (propagation des étiquettes,
     *  sur toutes) ou « leeds » (la méthode de Leeds de app-diagram-plus-core.js, entre lo et hi cM) → {nodes, links, clusters} */
    function clusters(spec) {
        const o = spec.o || {}, min = Math.max(0, num(o.min)), max = clamp(Math.round(num(o.max) || 120), 5, 400);
        const all = rows(spec, 'rows', 3000).map(r => ({name: str(r.name, 120), cm: clamp(num(r.cm), 0, 4000), shared: String(r.shared ?? '').split(/[;\n|]/).map(x => fold(x)).filter(Boolean), pid: Math.floor(num(r.pid)) || 0}))
            .filter(m => m.name && m.cm >= min).sort((a, b) => b.cm - a.cm || a.name.localeCompare(b.name)).slice(0, max);
        const nodes = []; const byName = new Map();
        all.forEach(m => { const k = fold(m.name); if (byName.has(k)) return; const n = {...m, i: nodes.length, group: -1}; nodes.push(n); byName.set(k, n); });
        const adj = nodes.map(() => new Set());
        nodes.forEach(n => n.shared.forEach(k => { const o2 = byName.get(k); if (o2 && o2 !== n) { adj[n.i].add(o2.i); adj[o2.i].add(n.i); } }));
        const links = []; adj.forEach((s, a) => s.forEach(b => { if (a < b) links.push([a, b]); }));
        let groups = [];
        if (o.method === 'leeds') {
            const lo = num(o.lo) || 90, hi = num(o.hi) || 400, DP = window.LCNDA_DIAGPLUS;
            if (DP?.leeds) { const Ld = DP.leeds(nodes.map(n => ({name: n.name, cm: n.cm, shared: [...adj[n.i]].map(j => nodes[j].name)})), {lo, hi, max: clamp(num(o.maxGroups) || 4, 1, 12)}); groups = Ld.clusters.map(c => c.map(i => byName.get(fold(Ld.list.find(x => x.i === i)?.name))?.i).filter(i => i != null)).filter(c => c.length); }
            else { // même règle que app-diagram-plus-core.js (chargé dans l'app) : la plus forte de la fourchette et ses correspondances en commun
                const pool = nodes.filter(n => n.cm >= lo && n.cm <= hi), taken = new Set();
                for (const n of pool) { if (taken.has(n.i) || groups.length >= clamp(num(o.maxGroups) || 4, 1, 12)) continue; const mates = [...adj[n.i]].filter(j => !taken.has(j) && nodes[j].cm >= lo && nodes[j].cm <= hi); if (!mates.length) continue; const c = [n.i, ...mates]; c.forEach(j => taken.add(j)); groups.push(c); }
            }
        } else {
            // propagation des étiquettes : chacune prend l'étiquette la plus fréquente de ses voisines (à égalité : celle de la plus forte en cM), jusqu'au repos
            const lab = nodes.map(n => n.i);
            for (let it = 0; it < 30; it++) {
                let moved = false;
                nodes.forEach(n => { const nb = [...adj[n.i]]; if (!nb.length) return; const cnt = new Map(); nb.forEach(j => cnt.set(lab[j], (cnt.get(lab[j]) || 0) + 1));
                    const best = Math.max(...cnt.values()); const cands = [...cnt.entries()].filter(([, c]) => c === best).map(([l]) => l);
                    const pickL = cands.includes(lab[n.i]) ? lab[n.i] : cands.sort((a, b) => nodes[b].cm - nodes[a].cm || a - b)[0];
                    if (pickL !== lab[n.i]) { lab[n.i] = pickL; moved = true; } });
                if (!moved) break;
            }
            const m = new Map(); nodes.forEach(n => { if (!adj[n.i].size) return; if (!m.has(lab[n.i])) m.set(lab[n.i], []); m.get(lab[n.i]).push(n.i); });
            groups = [...m.values()].filter(g => g.length >= 2).sort((a, b) => b.length - a.length || Math.max(...b.map(i => nodes[i].cm)) - Math.max(...a.map(i => nodes[i].cm)));
        }
        groups.forEach((g, k) => g.forEach(i => { nodes[i].group = k; }));
        return {nodes, links, clusters: groups};
    }
    function dnaNet(spec, W, fs) {
        const o = spec.o || {}, D = clusters(spec);
        if (!D.nodes.length) return empty(W, fs, 'Ajoute tes correspondances : nom, cM, et leurs correspondances en commun.');
        const h = H(spec, clamp(W * .66, 240, 1100)), cx = W / 2, cy = h / 2, noneC = color(o.cNone, '#a3abb6');
        const maxCm = Math.max(...D.nodes.map(n => n.cm)) || 1, rMax = clamp(num(o.dot) || Math.min(W, h) / 22, 4, 30), rad = n => Math.max(2.5, rMax * Math.sqrt(n.cm / maxCm));
        const G = D.clusters.length, loners = D.nodes.filter(n => n.group < 0);
        const pos = new Map();
        // les grappes autour d'un cercle (une seule : au centre), chaque grappe en tournesol ; les sans-groupe sur un anneau autour
        const ringR = G > 1 ? Math.min(W, h) * (loners.length ? .27 : .32) : 0;
        D.clusters.forEach((g, k) => {
            const a = -Math.PI / 2 + k * 2 * Math.PI / Math.max(1, G), gx = cx + ringR * Math.cos(a), gy = cy + ringR * Math.sin(a);
            const step = rMax * 1.05, mem = g.slice().sort((x, y) => D.nodes[y].cm - D.nodes[x].cm);
            mem.forEach((i, j) => { const rr = step * Math.sqrt(j) * 1.15, t = j * 2.39996; pos.set(i, [gx + rr * Math.cos(t), gy + rr * Math.sin(t)]); });
        });
        const outR = Math.min(W, h) * .46;
        loners.forEach((n, j) => { const a = -Math.PI / 2 + (j + .5) * 2 * Math.PI / Math.max(1, loners.length); pos.set(n.i, [cx + outR * Math.cos(a) * (W > h ? W / h * .9 : 1), cy + outR * Math.sin(a)]); });
        // les ronds ne se chevauchent pas : quelques passes qui les écartent, chacun tiré vers le centre de sa grappe
        const centers = D.clusters.map(g => { const p = g.map(i => pos.get(i)); return [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length]; });
        const P = D.nodes.map(n => pos.get(n.i).slice()), RR = D.nodes.map(rad);
        for (let it = 0; it < 90; it++) {
            let moved = 0;
            for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) {
                const dx = P[b][0] - P[a][0], dy = P[b][1] - P[a][1], d = Math.hypot(dx, dy) || .01, need = RR[a] + RR[b] + fs * .9;
                if (d < need) { const m = (need - d) / 2, ux = dx / d || 1, uy = dy / d; P[a][0] -= ux * m; P[a][1] -= uy * m; P[b][0] += ux * m; P[b][1] += uy * m; moved++; }
            }
            if (it < 25) D.nodes.forEach((n, i) => { if (n.group < 0) return; const c = centers[n.group]; P[i][0] += (c[0] - P[i][0]) * .03; P[i][1] += (c[1] - P[i][1]) * .03; });
            if (!moved && it >= 25) break;
        }
        D.nodes.forEach((n, i) => pos.set(n.i, P[i]));
        // bornes : rien ne sort du cadre
        const fit = ([x, y], r) => [clamp(x, r + 1, W - r - 1), clamp(y, r + 1, h - r - 1)];
        D.nodes.forEach(n => pos.set(n.i, fit(pos.get(n.i), rad(n))));
        const cOf = n => (n.group >= 0 ? pick(spec, n.group) : noneC);
        let s = '';
        if (o.edges !== false) D.links.slice(0, 4000).forEach(([a, b]) => { const [x1, y1] = pos.get(a), [x2, y2] = pos.get(b), same = D.nodes[a].group >= 0 && D.nodes[a].group === D.nodes[b].group;
            s += `<line x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}" stroke="${same ? cOf(D.nodes[a]) : 'currentColor'}" stroke-opacity="${same ? .45 : .13}" stroke-width="${same ? 1.3 : .8}"/>`; });
        const nLab = clamp(Math.round(num(o.labels ?? 12)), 0, 200), byCm = D.nodes.slice().sort((a, b) => b.cm - a.cm), labeled = new Set(byCm.slice(0, nLab).map(n => n.i));
        let labs = ''; const lboxes = [];
        D.nodes.forEach(n => {
            const [x, y] = pos.get(n.i), r = rad(n), c = cOf(n), nb = D.links.filter(l => l[0] === n.i || l[1] === n.i).length;
            const t = `${n.name} : ${fmt(n.cm)} cM — ${n.group >= 0 ? i18n('Groupe {n}', {n: n.group + 1}) : i18n('Sans groupe')} — ${plural(nb, '{n} correspondance en commun', '{n} correspondances en commun')}`;
            s += `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(r)}" fill="${c}" stroke="#ffffff" stroke-width="1"${PID1(n.pid)}>${tip(t)}</circle>`;
            if (labeled.has(n.i)) { const t2 = cut(n.name, Math.min(W * .3, 140), fs * .7), lw = textW(t2, fs * .7), anc = x < W * .2 ? 'start' : x > W * .8 ? 'end' : 'middle', lx = clamp(x, 2, W - 2), bx = anc === 'start' ? lx : anc === 'end' ? lx - lw : lx - lw / 2, ly = y - r - fs * .45, b = [bx, ly - fs * .4, lw, fs * .8];
                if (!lboxes.some(q => b[0] < q[0] + q[2] + 2 && b[0] + b[2] + 2 > q[0] && b[1] < q[1] + q[3] && b[1] + b[3] > q[1])) { lboxes.push(b); labs += T(lx, ly, t2, {size: fs * .7, anchor: anc, halo: HALO}); } }
        });
        const legend = D.clusters.map((g, k) => ({label: `${i18n('Groupe {n}', {n: k + 1})} (${g.length})`, color: pick(spec, k)}));
        if (loners.length) legend.push({label: `${i18n('Sans groupe')} (${loners.length})`, color: noneC});
        return {h, svg: s + labs, legend, desc: i18n('{n} correspondances, {g} grappes.', {n: D.nodes.length, g: G})};
    }

    /* ═════════ 12 📊 Répartition des cM partagés ═════════ */
    const LOG_EDGES = [5, 10, 20, 35, 60, 100, 170, 300, 500, 850, 1400, 2400, 4000];
    /** les tranches : [{a, b, n, names}] ; en log, les bornes LOG_EDGES (moins de 10 cM dans la première) ; sinon des tranches de « step » */
    function cmBins(values, {scale = 'log', step = 100, max = 4000} = {}) {
        const vals = (Array.isArray(values) ? values : []).map(v => (typeof v === 'object' && v ? v : {cm: v})).map(v => ({cm: clamp(num(v.cm), 0, 4000), name: str(v.name, 120)})).filter(v => v.cm > 0);
        let edges;
        if (scale === 'lin') { const st = clamp(num(step) || 100, 5, 1000), top = Math.min(4000, Math.max(st, Math.ceil(Math.max(...vals.map(v => v.cm), st) / st) * st, 0)); edges = []; for (let x = 0; x <= top + 1e-9 && edges.length < 802; x += st) edges.push(x); if (edges.length < 2) edges.push(st); }
        else edges = [0, ...LOG_EDGES.slice(1)].filter(e => e <= Math.max(max, 10));
        const bins = edges.slice(0, -1).map((a, i) => ({a, b: edges[i + 1], n: 0, names: []}));
        vals.forEach(v => { let k = bins.findIndex(b => v.cm >= b.a && v.cm < b.b); if (k < 0) k = bins.length - 1; bins[k].n++; if (bins[k].names.length < 30) bins[k].names.push(v.name); });
        return bins;
    }
    function cmHist(spec, W, fs) {
        const o = spec.o || {}, logS = o.scale !== 'lin', list = rows(spec, 'rows', 5000).map(r => ({cm: num(r.cm), name: str(r.name, 120)})).filter(r => r.cm > 0);
        if (!list.length) return empty(W, fs, 'Ajoute tes correspondances : un nom et les cM partagés.');
        const bins = cmBins(list, {scale: logS ? 'log' : 'lin', step: num(o.step) || 100});
        const scp = ext.diagramAdnChiffres?.SCP, SCP = (typeof scp === 'function' ? scp() : scp) || ext.dnaInternals?.SCP || [], MAIN = ext.diagramAdnChiffres?.MAIN_REL; // la table de la règle des cM (heritage-diagram-adn-chiffres.js)
        const rels = o.overlay === 'none' ? [] : SCP.filter(r => o.overlay === 'all' || !MAIN || MAIN.has(r[1]));
        const narrow = W < 520, labW = rels.length ? Math.min(narrow ? W * .34 : W * .28, Math.max(...rels.map(r => textW(r[0], fs * .76))) + 8) : Math.max(28, textW('999', fs * .74) + 10);
        const plotW = Math.max(60, W - labW - 6), maxX = logS ? 4000 : bins[bins.length - 1].b, lo = 5;
        const X = v => labW + (logS ? (Math.log10(clamp(v, lo, maxX)) - Math.log10(lo)) / (Math.log10(maxX) - Math.log10(lo)) : clamp(v, 0, maxX) / maxX) * plotW;
        const hh = clamp(W * .32, 120, 420), hiN = Math.max(1, ...bins.map(b => b.n)), ax = vAxis(0, hiN, labW, W, 6, hh - 6, fs), barC = color(o.barColor, '#4e79a7');
        let s = ax.svg;
        bins.forEach(b => { if (!b.n) return; const x1 = X(Math.max(b.a, logS ? lo : 0)) + .5, x2 = X(b.b) - .5, y = ax.Y(b.n);
            const t = i18n('De {a} à {b} cM : {n}', {a: fmt(b.a, 0), b: fmt(b.b, 0), n: plural(b.n, '{n} correspondance', '{n} correspondances')}) + (b.names.length ? ' — ' + b.names.slice(0, 8).join(', ') + (b.n > 8 ? '…' : '') : '');
            s += `<rect x="${r2(x1)}" y="${r2(y)}" width="${r2(Math.max(1, x2 - x1))}" height="${r2(Math.max(0, ax.Y(0) - y))}" fill="${barC}">${tip(t)}</rect>`;
            if (x2 - x1 > textW(String(b.n), fs * .7) + 2) s += T((x1 + x2) / 2, y - fs * .45, fmt(b.n, 0), {size: fs * .7, anchor: 'middle', weight: 600}); });
        // l'échelle des cM
        const tks = logS ? [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 3500] : R.ticks(0, maxX, narrow ? 4 : 7).ticks.filter(v => v <= maxX);
        let lastX = -1e9, y0 = hh;
        s += `<line x1="${r2(labW)}" x2="${r2(labW + plotW)}" y1="${r2(y0)}" y2="${r2(y0)}" stroke="currentColor" stroke-opacity=".5"/>`;
        tks.forEach(v => { const x = X(v); if (x - lastX < textW(fmt(v, 0), fs * .72) + fs * .5) return; lastX = x; s += T(x, y0 + fs * .8, fmt(v, 0), {size: fs * .72, anchor: 'middle', op: .8}); });
        s += T(labW - 6, y0 + fs * .8, 'cM', {size: fs * .72, anchor: 'end', weight: 600, op: .8});
        // les parentés possibles (Shared cM Project, comme la règle des cM) : de la plus petite à la plus grande valeur, trait à la moyenne
        let y = y0 + fs * 1.8; const bh = fs * .95, bandC = color(o.bandColor, '#8a94a6');
        rels.forEach(r => {
            const x1 = X(Math.max(r[3], logS ? lo : 0)), x2 = X(r[4]), xa = X(r[2]), n = list.filter(m => m.cm >= r[3] && m.cm <= r[4]).length;
            s += T(labW - 6, y + bh / 2, cut(i18n(r[0]), labW - 8, fs * .76), {size: fs * .76, anchor: 'end'})
                + `<rect x="${r2(x1)}" y="${r2(y)}" width="${r2(Math.max(2, x2 - x1))}" height="${r2(bh)}" rx="${r2(bh / 2)}" fill="${bandC}" fill-opacity=".32">${tip(i18n('{rel} : en moyenne {avg} cM, de {min} à {max} cM — {n} de tes correspondances dans cette fourchette', {rel: i18n(r[0]), avg: fmt(r[2], 0), min: fmt(r[3], 0), max: fmt(r[4], 0), n}))}</rect>`
                + `<line x1="${r2(xa)}" x2="${r2(xa)}" y1="${r2(y - 1)}" y2="${r2(y + bh + 1)}" stroke="${mix(bandC, '#000000', .45)}" stroke-width="2"/>`;
            y += fs * 1.45;
        });
        return {h: H(spec, y + fs * .2), svg: s, legend: rels.length ? [{label: i18n('Nombre de correspondances'), color: barC}, {label: i18n('Parentés possibles (Shared cM Project)'), color: bandC}] : [{label: i18n('Nombre de correspondances'), color: barC}],
            desc: i18n('{n} correspondances rangées par cM partagés.', {n: list.length})};
    }

    /* ═════════ 13–14 ⚖️ Succession : flux et arbre de dévolution ═════════ */
    const ROLES = {heir: 'Héritier', souche: 'Souche (représentée)', out: 'Écarté', spouse: 'Conjoint', parent: 'Parent'};
    const roleOf = v => { const t = fold(v); if (/^(souche|repr)/.test(t)) return 'souche'; if (/^(out|ecart|exclu|renon)/.test(t)) return 'out'; if (/^(spouse|conj|epou|veu)/.test(t)) return 'spouse'; if (/^(parent|pere|mere)/.test(t)) return 'parent'; return 'heir'; };
    const OUT_WHY = {pre: 'mort avant, sans descendant', nodesc: 'mort avant, sans descendant', ren: 'renonce', ind: 'indigne', notborn: 'pas encore né', degree: 'au-delà du 6e degré', loop: 'déjà compté', farther: 'plus éloigné en degré', norepr: 'pas de représentation ici', unknown: 'vivant au décès ? à vérifier'};
    /** les lignes → arbre : {list, roots, kids, byKey} ; chaque nœud {key, name, role, share (nombre), kin, note, up, depth, v (sa part, souche = somme)} */
    function succTree(spec) {
        const list = rows(spec, 'rows', 400).map((r, i) => ({key: str(r.id, 40) || `r${i}`, name: str(r.name, 120) || i18n('Sans nom'), parentRef: str(r.parent, 120), role: roleOf(r.role), share: frac(r.share), kin: str(r.kin, 80), note: str(r.note, 140), pid: Math.floor(num(r.pid)) || 0}));
        const byKey = new Map(list.map(n => [n.key, n])), byName = new Map(); list.forEach(n => { if (!byName.has(fold(n.name))) byName.set(fold(n.name), n); });
        list.forEach(n => { n.up = n.parentRef ? (byKey.get(n.parentRef) || byName.get(fold(n.parentRef)) || null) : null; if (n.up === n) n.up = null; });
        list.forEach(n => { const seen = new Set([n]); let p = n.up, d = 1; while (p && !seen.has(p) && d < 30) { seen.add(p); p = p.up; d++; } if (p) n.up = null; }); // une boucle : la ligne remonte au défunt
        list.forEach(n => { let d = 1, p = n.up; while (p && d < 30) { d++; p = p.up; } n.depth = d; });
        const kids = new Map(list.map(n => [n, []])); list.forEach(n => { if (n.up) kids.get(n.up).push(n); });
        const val = n => { if (n._v != null) return n._v; const ks = kids.get(n).filter(k => k.role !== 'out'); n._v = n.role === 'out' ? 0 : (n.share > 0 ? n.share : ks.reduce((a, k) => a + val(k), 0)); return n._v; };
        list.forEach(val); list.forEach(n => { n.v = n._v; delete n._v; });
        return {list, roots: list.filter(n => !n.up), kids, byKey};
    }
    /** les flux du défunt vers chaque héritier : {flows: [{from, to, v}], heirs: [{name, v}], total, out} (total = somme des héritiers qui reçoivent vraiment) */
    function succFlows(spec) {
        const Tr = succTree(spec), flows = [], heirs = [];
        const walk = (n, from) => { if (n.role === 'out' || !(n.v > 0)) return; flows.push({from, to: n.name, v: n.v, role: n.role}); const ks = Tr.kids.get(n).filter(k => k.role !== 'out' && k.v > 0); if (n.role === 'souche' && ks.length) ks.forEach(k => walk(k, n.name)); else heirs.push({name: n.name, v: n.v}); };
        const dead = str(spec.o?.deceased, 120) || i18n('Le défunt');
        Tr.roots.forEach(n => walk(n, dead));
        return {flows, heirs, total: heirs.reduce((a, h) => a + h.v, 0), out: Tr.list.filter(n => n.role === 'out')};
    }
    const totalLine = (tot, fs) => (Math.abs(tot - 1) < 1e-6 ? i18n('Total des parts : 1 ✓') : tot < 1 ? i18n('Total des parts : {t} — il manque {m}', {t: fracText(tot), m: fracText(1 - tot)}) : i18n('Total des parts : {t} — plus que 1 : vérifie les parts', {t: fracText(tot)}));
    const amountOf = (spec, v) => { const t = num(spec.o?.total); return t > 0 ? ` · ${fmt(t * v, 2)} ${str(spec.o?.unit, 12) || '€'}` : ''; };
    const roleColor = (spec, n, i) => (n.role === 'spouse' ? color(spec.o?.cSpouse, '#e15759') : n.role === 'parent' ? color(spec.o?.cParent, '#f28e2b') : n.role === 'souche' ? color(spec.o?.cSouche, '#9aa3ad') : pick(spec, i));
    function succSankey(spec, W, fs) {
        const o = spec.o || {}, Tr = succTree(spec), F = succFlows(spec);
        if (!F.flows.length) return empty(W, fs, 'Ajoute les héritiers et leur part (1/4, ⅜, 25 %…), ou prends-les dans un dossier de succession.');
        const dead = str(o.deceased, 120) || i18n('Le défunt');
        const nodes = Tr.list.filter(n => n.role !== 'out' && n.v > 0), maxD = Math.max(...nodes.map(n => n.depth));
        const lab = n => `${n.name} — ${fracText(n.v)} (${fmt(n.v * 100, 2)} %)${amountOf(spec, n.v)}`;
        const labW = Math.min(W * .48, Math.max(...nodes.map(n => textW(lab(n), fs * .8))) + 10), nodeW = clamp(fs * .9, 6, 18);
        const colX = d => (W - labW - nodeW) * d / Math.max(1, maxD);
        const leaves = nodes.filter(n => !Tr.kids.get(n).some(k => k.role !== 'out' && k.v > 0)).length, gap = fs * 1.1;
        const total = Math.max(1e-9, Tr.roots.filter(n => n.role !== 'out').reduce((a, n) => a + n.v, 0));
        const HH = H(spec, clamp(Math.max(200, leaves * fs * 3.1), 160, 2400)), k = (HH - gap * Math.max(0, leaves - 1) - fs * 1.4) / total;
        const at = new Map(); const cursor = new Map();
        // le défunt : une barre, en haut son nom
        const top0 = fs * 1.4; at.set('dead', {x: 0, y: top0, h: total * k});
        let s = '', i = 0;
        const place = (n, depth) => { const c = cursor.get(depth) ?? top0; const y = Math.max(c, n.up ? at.get(n.up.key).cy ?? c : c); at.set(n.key, {x: colX(depth), y, h: n.v * k}); cursor.set(depth, y + n.v * k + gap); };
        const order = []; const dfs = n => { if (n.role === 'out' || !(n.v > 0)) return; order.push(n); Tr.kids.get(n).forEach(dfs); }; Tr.roots.forEach(dfs);
        // de gauche à droite, chaque colonne dans l'ordre de l'arbre ; un enfant ne remonte pas au-dessus de son parent
        for (let d = 1; d <= maxD; d++) order.filter(n => n.depth === d).forEach(n => { place(n, d); const a = at.get(n.key); a.cy = a.y; });
        const outOff = new Map(); const ribbon = (p, c, v, fill, t) => {
            const pa = p === null ? at.get('dead') : at.get(p.key), ca = at.get(c.key), off = outOff.get(p === null ? 'dead' : p.key) || 0, hgt = v * k;
            outOff.set(p === null ? 'dead' : p.key, off + hgt);
            const x0 = pa.x + nodeW, y0 = pa.y + off, x1 = ca.x, y1 = ca.y, mx = (x0 + x1) / 2;
            return `<path d="M${r2(x0)},${r2(y0)} C${r2(mx)},${r2(y0)} ${r2(mx)},${r2(y1)} ${r2(x1)},${r2(y1)} L${r2(x1)},${r2(y1 + hgt)} C${r2(mx)},${r2(y1 + hgt)} ${r2(mx)},${r2(y0 + hgt)} ${r2(x0)},${r2(y0 + hgt)} Z" fill="${fill}" fill-opacity=".38">${tip(t)}</path>`;
        };
        const cOf = new Map(); order.forEach(n => { cOf.set(n.key, roleColor(spec, n, i)); if (n.role === 'heir') i++; });
        order.forEach(n => { const t = `${n.up ? n.up.name : dead} → ${lab(n)}${n.kin ? ' · ' + n.kin : ''}`; s += ribbon(n.up, n, n.v, cOf.get(n.key), t); });
        const d0 = at.get('dead'); s += `<rect x="0" y="${r2(d0.y)}" width="${r2(nodeW)}" height="${r2(Math.max(1, d0.h))}" fill="${color(o.cDead, '#3b4252')}">${tip('† ' + dead)}</rect>` + T(0, fs * .6, '† ' + cut(dead, W - 4, fs * .9), {size: fs * .9, weight: 700});
        order.forEach(n => { const a = at.get(n.key), c = cOf.get(n.key), souche = n.role === 'souche';
            s += `<rect x="${r2(a.x)}" y="${r2(a.y)}" width="${r2(nodeW)}" height="${r2(Math.max(1, a.h))}" fill="${souche ? '#ffffff' : c}" stroke="${c}"${souche ? ' stroke-dasharray="3 2"' : ''}${PID1(n.pid)}>${tip(lab(n) + (n.kin ? ' · ' + n.kin : '') + (souche ? ' · ' + i18n('représenté par ses descendants') : ''))}</rect>`;
            const ly = a.y + Math.max(a.h, fs) / 2, lx = a.x + nodeW + 4, room = W - lx - 2;
            s += T(lx, ly - (a.h >= fs * 2 && n.kin ? fs * .45 : 0), cut(lab(n), room, fs * .8), {size: fs * .8, weight: 600, halo: HALO});
            if (a.h >= fs * 2 && n.kin) s += T(lx, ly + fs * .55, cut(n.kin + (souche ? ' · ' + i18n('souche') : ''), room, fs * .7), {size: fs * .7, op: .8, halo: HALO}); });
        let h = Math.max(...[...at.values()].map(a => a.y + a.h)) + fs * .6;
        const notes = [totalLine(F.total, fs), F.out.length ? i18n('Écartés : {list}', {list: F.out.map(n => n.name + (n.note ? ` (${n.note})` : '')).join(', ')}) : '', o.warn !== false ? i18n('Calcul indicatif de l’app, à vérifier par un notaire.') : ''].filter(Boolean);
        notes.forEach(t => { s += sentence(W, fs, h + fs * .4, t); h += fs * 1.35; });
        return {h: h + fs * .2, svg: s, legend: [], desc: `${i18n('Flux de la succession')} — ${totalLine(F.total, fs)}`};
    }
    function devolTree(spec, W, fs) {
        const o = spec.o || {}, Tr = succTree(spec);
        if (!Tr.list.length) return empty(W, fs, 'Ajoute les héritiers (et qui les relie au défunt), ou prends-les dans un dossier de succession.');
        const dead = str(o.deceased, 120) || i18n('Le défunt'), F = succFlows(spec);
        const cOf = new Map(); let ci = 0; const walkC = n => { cOf.set(n.key, n.role === 'out' ? '#b8bec7' : roleColor(spec, n, ci)); if (n.role === 'heir') ci++; Tr.kids.get(n).forEach(walkC); }; Tr.roots.forEach(walkC);
        const leafCount = n => { const ks = Tr.kids.get(n); return ks.length ? ks.reduce((a, k) => a + leafCount(k), 0) : 1; };
        const leaves = Tr.roots.reduce((a, n) => a + leafCount(n), 0), maxD = Math.max(...Tr.list.map(n => n.depth));
        const boxH = fs * 2.7, line2 = n => [n.kin, n.role === 'souche' ? i18n('souche : représenté(e)') : n.role === 'out' ? (n.note || i18n('écarté(e)')) : n.note].filter(Boolean).join(' · ');
        const tree = o.layout === 'tree' || (o.layout !== 'list' && W / Math.max(1, leaves) >= 118);
        const pill = (x, y, v, c) => { const t = fracText(v), w = textW(t, fs * .78) + 10; return `<rect x="${r2(x - w / 2)}" y="${r2(y - fs * .62)}" width="${r2(w)}" height="${r2(fs * 1.24)}" rx="${r2(fs * .62)}" fill="#ffffff" stroke="${c}"/>` + T(x, y + .5, t, {size: fs * .78, anchor: 'middle', weight: 700}); };
        const box = (x, y, w, n, c) => {
            const out = n.role === 'out', souche = n.role === 'souche', t = `${n.name}${n.kin ? ' · ' + n.kin : ''} — ${out ? i18n('ne reçoit rien') : fracText(n.v) + ` (${fmt(n.v * 100, 2)} %)${amountOf(spec, n.v)}`}${n.note ? ' · ' + n.note : ''}`;
            return `<g${PID1(n.pid)}><rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(boxH)}" rx="6" fill="${out ? '#f2f3f5' : souche ? '#ffffff' : mix('#ffffff', c, .16)}" stroke="${c}" stroke-width="${souche ? 1.2 : 1.5}"${souche || out ? ' stroke-dasharray="4 3"' : ''}>${tip(t)}</rect>`
                + T(x + 8, y + boxH * .36, cut(n.name, w - 14, fs * .85), {size: fs * .85, weight: 700, op: out ? .6 : 0})
                + T(x + 8, y + boxH * .72, cut(line2(n), w - 14, fs * .7), {size: fs * .7, op: out ? .55 : .8}) + '</g>';
        };
        const deadBox = (x, y, w) => `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(boxH)}" rx="6" fill="${color(o.cDead, '#3b4252')}">${tip('† ' + dead)}</rect>` + T(x + w / 2, y + boxH / 2, cut('† ' + dead, w - 10, fs * .9), {size: fs * .9, weight: 700, anchor: 'middle', fill: '#ffffff'});
        let s = '', h;
        if (tree) { // de haut en bas : le défunt, puis chaque degré ; la part écrite sur la branche
            const colW = W / leaves, bw = Math.min(colW - 10, 190), vy = boxH * 2.2; let leaf = 0; const pos = new Map();
            const lay = n => { const ks = Tr.kids.get(n); if (!ks.length) { pos.set(n.key, (leaf++ + .5) * colW); return; } ks.forEach(lay); pos.set(n.key, (pos.get(ks[0].key) + pos.get(ks[ks.length - 1].key)) / 2); };
            Tr.roots.forEach(lay);
            const dx = W / 2, dw = Math.min(W - 10, Math.max(160, textW('† ' + dead, fs * .9) + 24));
            const edge = (x0, y0, x1, y1, c, v, out) => `<path d="M${r2(x0)},${r2(y0)} V${r2((y0 + y1) / 2)} H${r2(x1)} V${r2(y1)}" fill="none" stroke="${c}" stroke-width="1.6"${out ? ' stroke-dasharray="4 3" stroke-opacity=".6"' : ''}/>` + (out ? '' : pill(x1, (y0 + y1) / 2 + (y1 - y0) / 4, v, c));
            s += deadBox(dx - dw / 2, 0, dw);
            const draw = n => { const x = pos.get(n.key), y = (n.depth) * vy, px = n.up ? pos.get(n.up.key) : dx, py = n.up ? (n.depth - 1) * vy + boxH : boxH, c = cOf.get(n.key);
                s += edge(px, py, x, y, c, n.v, n.role === 'out'); Tr.kids.get(n).forEach(draw); };
            Tr.roots.forEach(draw);
            Tr.list.forEach(n => { s += box(pos.get(n.key) - bw / 2, n.depth * vy, bw, n, cOf.get(n.key)); });
            h = maxD * vy + boxH;
        } else { // en liste (écran étroit) : une ligne par personne, décalée selon le degré
            const ind = clamp(W * .07, 14, 34), rowH = boxH + fs * .7; let y = 0; const ys = new Map();
            s += deadBox(0, 0, Math.min(W, Math.max(160, textW('† ' + dead, fs * .9) + 24)));
            const draw = n => { y += rowH; ys.set(n.key, y); const x = n.depth * ind, c = cOf.get(n.key), px = (n.depth - 1) * ind + 10, py = n.up ? ys.get(n.up.key) + boxH : boxH;
                const pw2 = textW(fracText(n.v), fs * .78) + 14, bx = x + (n.role === 'out' ? 0 : pw2);
                s += `<path d="M${r2(px)},${r2(py)} V${r2(y + boxH / 2)} H${r2(bx)}" fill="none" stroke="${c}" stroke-width="1.5"${n.role === 'out' ? ' stroke-dasharray="4 3" stroke-opacity=".6"' : ''}/>`;
                if (n.role !== 'out') s += pill(x + pw2 / 2 + 2, y + boxH / 2, n.v, c);
                s += box(bx, y, Math.max(60, W - bx), n, c); Tr.kids.get(n).forEach(draw); };
            Tr.roots.forEach(draw); h = y + boxH;
        }
        h += fs * .6;
        const notes = [totalLine(F.total, fs), o.warn !== false ? i18n('Calcul indicatif de l’app (⚖️ Successions), à vérifier par un notaire.') : ''].filter(Boolean);
        notes.forEach(t => { s += sentence(W, fs, h + fs * .4, t); h += fs * 1.35; });
        const used = new Set(Tr.list.map(n => n.role));
        const legend = [['heir', pick(spec, 0)], ['souche', color(o.cSouche, '#9aa3ad')], ['spouse', color(o.cSpouse, '#e15759')], ['parent', color(o.cParent, '#f28e2b')], ['out', '#b8bec7']].filter(([r]) => used.has(r)).map(([r, c]) => ({label: i18n(ROLES[r]), color: c}));
        return {h: h + fs * .2, svg: s, legend, desc: `${i18n('Arbre de dévolution')} — ${totalLine(F.total, fs)}`};
    }
    /** le calcul de l'app (LCNDA_SUCC_CORE.compute → R.rows) → les lignes de ces deux diagrammes */
    function fromCompute(Rz) {
        if (!Rz || Rz.error || !Array.isArray(Rz.rows)) return [];
        const ids = new Set(Rz.rows.map(r => String(r.id)));
        return Rz.rows.slice(0, 400).map(r => ({id: String(r.id), name: String(r.name || ''), parent: r.parent != null && ids.has(String(r.parent)) ? String(r.parent) : '', role: ['heir', 'souche', 'out', 'spouse', 'parent'].includes(r.role) ? r.role : 'heir',
            share: r.role === 'out' ? '0' : String(r.share || '0'), kin: String(r.kin || ''), note: r.role === 'out' ? i18n(OUT_WHY[['ren', 'ind', 'notborn'].includes(r.timing) ? r.timing : r.reason] || OUT_WHY[r.timing] || 'écarté(e)') : r.unknown ? i18n(OUT_WHY.unknown) : ''}));
    }

    /* ═════════ 15 🪪 Infographie d'une vie ═════════ */
    const REL_ROLES = [['Père', 'Parents'], ['Mère', 'Parents'], ['Conjoint', 'Conjoints'], ['Enfant', 'Enfants']];
    /** les chiffres clés : âge, enfants, lieux, sources, métiers (ce qui est écrit, sinon compté dans les tableaux) */
    function lifeFigures(spec) {
        const o = spec.o || {}, ev = rows(spec, 'rows', 200), rel = rows(spec, 'rels', 200);
        const b = yearOf(o.birth), d = yearOf(o.death);
        let age = String(o.age ?? '').trim() !== '' ? Math.round(num(o.age)) : (b != null && d != null && d >= b ? d - b : null);
        if (age != null && (age < 0 || age > 130)) age = null;
        const kids = String(o.children ?? '').trim() !== '' ? Math.max(0, Math.round(num(o.children))) : rel.filter(r => fold(r.role).startsWith('enfant')).length;
        const places = String(o.places ?? '').trim() !== '' ? Math.max(0, Math.round(num(o.places))) : new Set([o.birthPlace, o.deathPlace, ...ev.map(r => r.place)].map(fold).filter(Boolean)).size;
        const jobs = str(o.jobs, 200).split(/\s*[,;]\s*/).filter(Boolean);
        return {age, kids, places, sources: Math.max(0, Math.round(num(o.sources))), media: Math.max(0, Math.round(num(o.media))), jobs, b, d};
    }
    const MONTHS_FULL = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    /** « 1818-03-12 » → « 12 mars 1818 » ; « 1818-03 » → « mars 1818 » ; sinon tel quel */
    const humanDate = v => { const t = str(v, 30), m = t.match(/^(\d{3,4})-(\d{1,2})(?:-(\d{1,2}))?$/); if (!m || +m[2] < 1 || +m[2] > 12) return t; const mo = i18n(MONTHS_FULL[+m[2] - 1]); return m[3] && +m[3] > 0 ? `${+m[3]} ${mo} ${m[1]}` : `${mo} ${m[1]}`; };
    function lifePoster(spec, W, fs) {
        const first = lifeDraw(spec, W, fs, 0, 0); if (spec.o?.a4 === false || !first.ok) return first;
        const target = W * Math.SQRT2 - fs * 6, room = target - first.y; if (room <= fs * 2) return {...first, h: Math.max(first.y, target)};
        const extra = Math.min(room * .45, W * .35), lines = Math.max(0, Math.floor((room - extra - fs * 2) / (fs * 1.3)));
        const second = lifeDraw(spec, W, fs, extra, lines);
        return {...second, h: Math.max(second.y, target)};
    }
    function lifeDraw(spec, W, fs, extraMap, listLines) {
        const o = spec.o || {}, F = lifeFigures(spec), name = str(o.name, 120);
        if (!name) { const e = empty(W, fs, 'Choisis une personne (onglet « Depuis l’app »), ou écris son nom dans les réglages.'); return {...e, y: e.h, ok: false}; }
        const accent = color(o.accent, '#2f5d8a'), pad = fs * .9, narrow = W < 560;
        let s = '', y = 0;
        // 1. le bandeau : nom, dates et lieux
        const life = [F.b != null || o.birth ? `° ${humanDate(o.birth) || '?'}${o.birthPlace ? ' · ' + str(o.birthPlace, 60) : ''}` : '', o.death ? `† ${humanDate(o.death)}${o.deathPlace ? ' · ' + str(o.deathPlace, 60) : ''}` : ''].filter(Boolean);
        const bandH = fs * (narrow ? 4.6 + life.length * 1.25 : 5.4);
        s += `<rect x="0" y="0" width="${r2(W)}" height="${r2(bandH)}" rx="10" fill="${accent}"/>` + T(pad, fs * 1.9, cut(name, W - pad * 2, fs * 1.9), {size: fs * 1.9, weight: 800, fill: inkOn(accent)});
        if (narrow) life.forEach((l, i) => { s += T(pad, fs * (3.6 + i * 1.25), cut(l, W - pad * 2, fs * .85), {size: fs * .85, fill: inkOn(accent)}); });
        else s += T(pad, fs * 3.8, cut(life.join('   '), W - pad * 2, fs * .95), {size: fs * .95, fill: inkOn(accent)});
        y = bandH + fs;
        // 2. les chiffres clés
        const tiles = [[F.age != null ? fmt(F.age, 0) : '?', o.living ? i18n('ans aujourd’hui') : i18n('ans de vie')], [fmt(F.kids, 0), F.kids > 1 ? i18n('enfants') : i18n('enfant')],
            [fmt(F.places, 0), F.places > 1 ? i18n('lieux') : i18n('lieu')], [fmt(F.sources, 0), F.sources > 1 ? i18n('sources') : i18n('source')]];
        const cols = narrow ? 2 : 4, tw = (W - fs * .6 * (cols - 1)) / cols, th = fs * 3.6;
        tiles.forEach(([v, l], i) => { const x = (i % cols) * (tw + fs * .6), yy = y + Math.floor(i / cols) * (th + fs * .6);
            s += `<rect x="${r2(x)}" y="${r2(yy)}" width="${r2(tw)}" height="${r2(th)}" rx="8" fill="${mix('#ffffff', accent, .1)}" stroke="${mix('#ffffff', accent, .35)}"/>`
                + T(x + tw / 2, yy + th * .4, v, {size: fs * 1.6, anchor: 'middle', weight: 800, fill: accent}) + T(x + tw / 2, yy + th * .78, cut(l, tw - 6, fs * .78), {size: fs * .78, anchor: 'middle', op: .8}); });
        y += Math.ceil(tiles.length / cols) * (th + fs * .6);
        if (F.jobs.length) { s += T(0, y + fs * .5, cut(`${i18n('Métiers')} : ${F.jobs.join(', ')}`, W, fs * .9), {size: fs * .9, weight: 600}); y += fs * 1.6; }
        // 3. la carte des lieux (points sur un cadre, sans fond) et la famille proche
        const ev = rows(spec, 'rows', 200).map(r => ({date: str(r.date, 20), label: str(r.label, 60), place: str(r.place, 80), lat: num(r.lat), lon: num(r.lon), has: String(r.lat ?? '').trim() !== '' && String(r.lon ?? '').trim() !== ''})).map(r => ({...r, year: yearOf(r.date)}));
        const pts = []; ev.filter(r => r.has && Math.abs(r.lat) <= 90 && Math.abs(r.lon) <= 180).forEach(r => { const k = fold(r.place) || `${r.lat},${r.lon}`; const p = pts.find(q => q.k === k); if (p) p.n++; else pts.push({k, name: r.place, lat: r.lat, lon: r.lon, n: 1, year: r.year}); });
        const mapW = narrow ? W : W * .5 - fs * .5, mapH = (narrow ? Math.min(W * .62, 260) : Math.min(mapW * .8, 300)) + (extraMap || 0), mx = 0, my = y;
        s += T(mx, my + fs * .5, i18n('Les lieux de sa vie'), {size: fs * .95, weight: 700}); const fy = my + fs * 1.2;
        s += `<rect x="${r2(mx)}" y="${r2(fy)}" width="${r2(mapW)}" height="${r2(mapH)}" rx="8" fill="${mix('#ffffff', accent, .05)}" stroke="currentColor" stroke-opacity=".15"/>`;
        if (pts.length) {
            let la0 = Math.min(...pts.map(p => p.lat)), la1 = Math.max(...pts.map(p => p.lat)), lo0 = Math.min(...pts.map(p => p.lon)), lo1 = Math.max(...pts.map(p => p.lon));
            const padDeg = Math.max(.05, (la1 - la0) * .15, (lo1 - lo0) * .15); la0 -= padDeg; la1 += padDeg; lo0 -= padDeg; lo1 += padDeg;
            const kx = Math.cos(((la0 + la1) / 2) * Math.PI / 180), sx = (mapW - 24) / Math.max(1e-6, (lo1 - lo0) * kx), sy = (mapH - 24) / Math.max(1e-6, la1 - la0), sc = Math.min(sx, sy);
            const ox = mx + (mapW - (lo1 - lo0) * kx * sc) / 2, oy = fy + (mapH - (la1 - la0) * sc) / 2, P = p => [ox + (p.lon - lo0) * kx * sc, oy + (la1 - p.lat) * sc];
            const path = ev.filter(r => r.has).map(r => P(r)); if (path.length > 1) s += `<polyline points="${path.map(([a, b]) => `${r2(a)},${r2(b)}`).join(' ')}" fill="none" stroke="${accent}" stroke-opacity=".35" stroke-width="1.5" stroke-dasharray="4 3"/>`;
            const boxes = [];
            pts.slice(0, 40).forEach(p => { const [x, yy] = P(p), r = clamp(fs * .3 + p.n * fs * .08, fs * .3, fs * .7);
                s += `<circle cx="${r2(x)}" cy="${r2(yy)}" r="${r2(r)}" fill="${accent}" stroke="#ffffff" stroke-width="1">${tip(`${p.name || '?'} : ${plural(p.n, '{n} événement', '{n} événements')}`)}</circle>`;
                const lw = textW(p.name, fs * .7), right = x + r + 3 + lw < mx + mapW - 2, bx = right ? x + r + 3 : x - r - 3 - lw, box = [bx, yy - fs * .45, lw, fs * .9];
                if (p.name && !boxes.some(b => box[0] < b[0] + b[2] && box[0] + box[2] > b[0] && box[1] < b[1] + b[3] && box[1] + box[3] > b[1])) { boxes.push(box); s += T(bx, yy, p.name, {size: fs * .7, halo: HALO}); } });
        } else s += T(mx + mapW / 2, fy + mapH / 2, cut(i18n('Aucun lieu avec ses coordonnées'), mapW - 10, fs * .8), {size: fs * .8, anchor: 'middle', op: .6});
        let famY = narrow ? fy + mapH + fs * 1.2 : my, famX = narrow ? 0 : mapW + fs, famW = narrow ? W : W - famX;
        const rel = rows(spec, 'rels', 200).map(r => ({role: str(r.role, 30), name: str(r.name, 120), years: str(r.years, 30), note: str(r.note, 40), pid: Math.floor(num(r.pid)) || 0})).filter(r => r.name);
        s += T(famX, famY + fs * .5, i18n('Sa famille proche'), {size: fs * .95, weight: 700}); famY += fs * 1.5;
        const groups = [['Parents', r => /^(pere|mere|parent)/.test(fold(r.role))], ['Conjoints', r => /^(conj|epou|mari|femme)/.test(fold(r.role))], ['Enfants', r => /^enfant/.test(fold(r.role))]];
        const maxLines = narrow ? 8 : Math.max(4, Math.floor((mapH - fs) / (fs * 1.25)));
        let lines = 0;
        groups.forEach(([g, test]) => { const l = rel.filter(test); if (!l.length || lines >= maxLines) return;
            s += T(famX, famY + fs * .45, i18n(g), {size: fs * .78, weight: 700, fill: accent}); famY += fs * 1.2; lines++;
            const shown = l.slice(0, Math.max(1, maxLines - lines));
            shown.forEach(r => { const t = `${r.name}${r.years ? ` (${r.years})` : ''}${r.note ? ` · ${i18n('mariage')} ${r.note}` : ''}`; s += `<g${PID1(r.pid)}>${T(famX + fs * .6, famY + fs * .45, cut(t, famW - fs * .8, fs * .78), {size: fs * .78})}</g>`; famY += fs * 1.2; lines++; });
            if (l.length > shown.length) { s += T(famX + fs * .6, famY + fs * .45, i18n('… et {n} de plus', {n: l.length - shown.length}), {size: fs * .72, op: .7}); famY += fs * 1.2; } });
        if (!rel.length) { s += T(famX, famY + fs * .45, i18n('Personne de sa famille dans le tableau'), {size: fs * .78, op: .6}); famY += fs * 1.2; }
        y = Math.max(fy + mapH, famY) + fs * 1.2;
        // 4. la frise de sa vie
        const dated = ev.filter(r => r.year != null).sort((a, b) => a.year - b.year);
        const y0 = F.b ?? dated[0]?.year, y1 = F.d ?? (o.living ? new Date().getFullYear() : dated[dated.length - 1]?.year);
        s += T(0, y + fs * .5, i18n('Les grandes dates'), {size: fs * .95, weight: 700}); y += fs * 1.6;
        if (y0 != null && y1 != null && dated.length) {
            const a = Math.min(y0, dated[0].year), b = Math.max(y1, dated[dated.length - 1].year, a + 1), X = v => fs + (v - a) / (b - a) * (W - fs * 2), ly = y + fs * 3.2;
            s += `<line x1="${r2(X(a))}" x2="${r2(X(b))}" y1="${r2(ly)}" y2="${r2(ly)}" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>`;
            const slots = []; const maxE = narrow ? 8 : 14;
            dated.slice(0, 60).forEach((r, i) => { const x = X(r.year); s += `<circle cx="${r2(x)}" cy="${r2(ly)}" r="${r2(fs * .32)}" fill="#ffffff" stroke="${accent}" stroke-width="2">${tip(`${r.date} · ${r.label}${r.place ? ' · ' + r.place : ''}`)}</circle>`;
                if (i >= maxE) return; const t = `${r.year} ${r.label}`, w = Math.min(textW(t, fs * .7), W * .4), up = i % 2 === 0, row = up ? 0 : 1;
                const bx = clamp(x - w / 2, 0, W - w - fs * .6); if (slots.some(sl => sl.row === row && bx < sl.x + sl.w + 4 && bx + w + 4 > sl.x)) return; slots.push({row, x: bx, w});
                s += `<line x1="${r2(x)}" x2="${r2(x)}" y1="${r2(ly + (up ? -fs * .4 : fs * .4))}" y2="${r2(ly + (up ? -fs * 1.6 : fs * 1.6))}" stroke="${accent}" stroke-opacity=".4"/>` + T(bx, ly + (up ? -fs * 2.1 : fs * 2.2), cut(t, w + 2, fs * .7), {size: fs * .7}); });
            y = ly + fs * 3;
        } else { s += T(0, y + fs * .5, i18n('Aucune date à placer'), {size: fs * .8, op: .6}); y += fs * 1.6; }
        // 5. sa vie en dates (pour remplir la page A4 : autant de lignes que la place le permet)
        if (listLines > 1 && dated.length) {
            s += T(0, y + fs * .5, i18n('Sa vie en dates'), {size: fs * .95, weight: 700}); y += fs * 1.5;
            const dw = Math.min(W * .3, Math.max(...dated.map(r => textW(humanDate(r.date), fs * .78))) + fs);
            dated.slice(0, listLines - 1).forEach(r => { s += T(0, y + fs * .5, humanDate(r.date), {size: fs * .78, weight: 600, fill: accent}) + T(dw, y + fs * .5, cut(`${r.label}${r.place ? ' · ' + r.place : ''}`, W - dw, fs * .78), {size: fs * .78}); y += fs * 1.3; });
            y += fs * .4;
        }
        s += T(0, y + fs * .6, cut([i18n('Sources : {n}', {n: fmt(F.sources, 0)}), F.media ? i18n('Médias : {n}', {n: fmt(F.media, 0)}) : ''].filter(Boolean).join(' · '), W, fs * .8), {size: fs * .8, op: .75}); y += fs * 1.6;
        // A4 en hauteur : la page garde la forme de la feuille (√2) — lifePoster agrandit la carte et ajoute la liste des dates
        return {h: y, y, ok: true, svg: s, legend: [], desc: i18n('Infographie de la vie de {name}', {name})};
    }

    /* ═════════ « Depuis l'app » ═════════ */
    const api = q => A().api('diagram_nouveaux2', q);
    const kiosk = () => typeof document !== 'undefined' && !!document.body && (document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly'));
    const PK = (name, o = {}) => (window.LCNDA_PICKER?.pickerField ? window.LCNDA_PICKER.pickerField({name, kind: 'person', ...o}) : '');
    const startId = () => Number(A()?.state?.bootstrap?.startPersonId) || null;
    const rootField = (label = 'Personne de départ') => `<span class="pk-lab">${esc(i18n(label))}</span>${PK('dn2_root', {value: startId()})}`;
    const rootOf = pane => Number(pane.querySelector('[name="dn2_root"]')?.value) || startId() || 0;
    const val = (pane, k) => pane.querySelector(`[data-dn2="${k}"]`)?.value || '';
    const sel = (label, k, opts, def = '') => `<label>${esc(i18n(label))}<select data-dn2="${k}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(def) ? 'selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>`;
    const SIDE = sel('Quelle moitié', 'side', [['', 'Toute l’ascendance'], ['p', 'Côté père'], ['m', 'Côté mère']]);
    const GENS = (def, min, max) => sel('Générations', 'gens', Array.from({length: max - min + 1}, (_, i) => [min + i, i18n('{n} générations', {n: min + i})]), def);
    const box = (title, intro, inner, go = 'Prendre dans ma base') => `<div class="h-dg-app dn2-app"><h4>${esc(i18n(title))}</h4><p class="muted">${esc(i18n(intro))}</p>${inner}<button type="button" class="button small" data-dn2-go>${esc(i18n(go))}</button><p class="muted" data-dn2-msg aria-live="polite"></p></div>`;
    const titleIf = (s, kind, t) => { s.o = s.o || {}; if (!s.o.title || s.o.title === K[kind].sample().o?.title) s.o.title = i18n(t); };
    function bindGo(pane, run) {
        const btn = pane.querySelector('[data-dn2-go]'), msg = pane.querySelector('[data-dn2-msg]'); if (!btn) return;
        btn.addEventListener('click', async () => { btn.disabled = true; if (msg) msg.innerHTML = window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(i18n('Lecture de ta généalogie…'), {inline: true}) : esc(i18n('Lecture de ta généalogie…'));
            try { const t = await run(); A()?.toast?.(t || i18n('Données prises dans ta base.')); if (msg?.isConnected) msg.textContent = ''; } catch (e) { if (msg) msg.textContent = '⚠️ ' + i18n(String(e?.message || e)); } finally { btn.disabled = false; } });
    }
    const app = (html, run, init = null) => ({html, bind: (pane, io) => { init?.(pane, io); bindGo(pane, async () => { const s = io.spec(); const msg = await run(pane, s); io.apply(s); return msg; }); }});
    const APPS = {
        n2impasses: app(() => box('🧱 L’ascendance d’une personne', 'Génération par génération : les parents qui manquent, et la raison notée dans l’app (branche fermée, « 🧱 Je bloque ici »).', `${rootField()}${GENS(8, 3, 14)}${SIDE}`),
            async (pane, s) => { const r = await api({what: 'impasses', root: rootOf(pane), gens: val(pane, 'gens'), side: val(pane, 'side')}); if (!r.rows?.length) throw new Error('Aucun parent manquant sur ces générations : bravo !');
                s.rows = r.rows.map(x => ({gen: String(x.gen), reason: x.reason, n: String(x.n), ids: x.ids})); s.gens = (r.gens || []).map(x => ({gen: String(x.gen), possible: String(x.possible), found: String(x.found)}));
                titleIf(s, 'n2impasses', i18n('Tes impasses — {name}', {name: r.root_name})); return i18n('{n} générations prises dans ta base.', {n: new Set(r.rows.map(x => x.gen)).size}); }),
        n2srcgen: app(() => box('🗂️ L’ascendance d’une personne', 'Pour chaque génération d’ancêtres : combien ont une source d’état civil, de registre paroissial, de notaire, de recensement, militaire ou autre (d’après le titre de la source, sinon la sorte d’acte et son année).', `${rootField()}${GENS(6, 2, 12)}${SIDE}`),
            async (pane, s) => { const r = await api({what: 'srcgen', root: rootOf(pane), gens: val(pane, 'gens'), side: val(pane, 'side')}); if (!r.rows?.length) throw new Error('Aucun ancêtre trouvé pour cette personne.');
                s.rows = r.rows.map(x => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, String(v)]))); titleIf(s, 'n2srcgen', i18n('Mes sources par génération — {name}', {name: r.root_name}));
                return i18n('{n} générations prises dans ta base.', {n: r.rows.length}); }),
        n2progres: app(() => box('📈 Ce que tu as ajouté', 'Chaque mois : les personnes, les sources, les actes (événements) et les médias ajoutés. Les sources n’ont pas de date d’ajout dans la base : on prend celle du journal des changements.', sel('Mois montrés', 'months', [[12, '12 derniers mois'], [24, '24 derniers mois'], [60, '5 dernières années'], [600, 'Depuis le début']], 24)),
            async (pane, s) => { const r = await api({what: 'progress', months: val(pane, 'months')}); if (!r.rows?.length) throw new Error('Rien de daté dans ta base pour l’instant.');
                s.rows = r.rows.map(x => ({month: x.month, persons: String(x.persons), sources: String(x.sources), events: String(x.events), media: String(x.media)}));
                const b = r.before || {}; s.o = {...(s.o || {}), base: String((b.persons || 0) + (b.sources || 0) + (b.events || 0) + (b.media || 0))};
                const u = r.undated || {}; const parts = [u.sources ? i18n('{n} sources sans date dans le journal (importées) ne sont pas comptées', {n: u.sources}) : '', u.persons + u.events + u.media ? i18n('{n} fiches, actes ou médias sans date d’ajout', {n: u.persons + u.events + u.media}) : ''].filter(Boolean);
                s.o.note = parts.length ? i18n('Sources : date du journal des changements.') + ' ' + parts.join(' ; ') + '.' : i18n('Sources : date du journal des changements.');
                titleIf(s, 'n2progres', 'Ta progression'); return i18n('{n} mois pris dans ta base.', {n: r.rows.length}); }),
    };
    // 🧬 ADN : le test, et les noms seulement si on le demande (jamais en mode consultation)
    const dnaHtml = (title, intro, extra = '') => box(title, intro, `<label>${esc(i18n('Test ADN'))}<select data-dn2="kit"><option value="">${esc(i18n('Chargement…'))}</option></select></label>${extra}<label class="checkbox-line"><input type="checkbox" data-dn2="names"${kiosk() ? ' disabled' : ''}> ${esc(i18n('Écrire le nom des correspondances (pas pour un export partagé)'))}</label>`);
    const dnaInit = pane => { const s = pane.querySelector('[data-dn2="kit"]'); if (!s) return; api({what: 'dna'}).then(d => { s.innerHTML = (d.kits || []).length ? d.kits.map(k => `<option value="${Number(k.id) || 0}">${esc(k.name)}</option>`).join('') : `<option value="">${esc(i18n('Aucun test ADN'))}</option>`; }).catch(() => { s.innerHTML = '<option value="">—</option>'; }); };
    const dnaGet = async pane => { const d = await api({what: 'dna', kit: val(pane, 'kit') || '', names: pane.querySelector('[data-dn2="names"]')?.checked && !kiosk() ? '1' : ''}); if (!d.rows?.length) throw new Error('Aucune correspondance ADN pour ce test (onglet ADN → Correspondances).'); return d; };
    const MIN = sel('Correspondances d’au moins', 'min', [['', 'toutes'], ['20', '20 cM'], ['90', '90 cM']]);
    APPS.n2adnres = app(() => dnaHtml('🕸️ Les correspondances d’un test', 'Chaque correspondance est un rond (plus gros = plus de cM) ; un trait la relie à ses « correspondances en commun ». Les grappes de couleur montrent souvent une même branche.',
        sel('Grappes', 'method', [['', 'Trouvées dans le réseau (toutes)'], ['leeds', 'Méthode de Leeds (90 à 400 cM)']]) + MIN),
        async (pane, s) => { const d = await dnaGet(pane); if (!d.rows.some(r => r.shared)) throw new Error('Il manque les « correspondances en commun » : remplis-les dans l’onglet ADN (ou importe-les).');
            s.rows = d.rows.map(r => ({name: r.name, cm: String(r.cm), side: r.side, shared: r.shared, pid: r.pid ? String(r.pid) : ''})); s.o = {...(s.o || {}), method: val(pane, 'method'), min: val(pane, 'min')}; titleIf(s, 'n2adnres', 'Grappes de correspondances ADN');
            return i18n('{n} correspondances prises dans l’onglet ADN.', {n: d.rows.length}); }, dnaInit);
    APPS.n2cmhist = app(() => dnaHtml('📊 Les correspondances d’un test', 'Combien de correspondances dans chaque tranche de cM, avec dessous les parentés possibles (Shared cM Project, comme la règle des cM).',
        sel('Échelle', 'scale', [['', 'Logarithmique (les petites valeurs lisibles)'], ['lin', 'Linéaire']]) + MIN),
        async (pane, s) => { const d = await dnaGet(pane), min = Number(val(pane, 'min')) || 0; s.rows = d.rows.filter(r => r.cm > 0 && r.cm >= min).map(r => ({name: r.name, cm: String(r.cm)})); s.o = {...(s.o || {}), scale: val(pane, 'scale')}; if (!s.rows.length) throw new Error('Aucune correspondance avec des cM pour ce test.');
            titleIf(s, 'n2cmhist', 'Répartition des cM partagés'); return i18n('{n} correspondances prises dans l’onglet ADN.', {n: s.rows.length}); }, dnaInit);
    // ⚖️ Succession : un dossier de l'onglet Successions, calculé par l'app
    const succHtml = (title, extra = '') => box(title, 'Un dossier de l’onglet ⚖️ Successions : les héritiers et leurs parts, comme l’app les calcule (indicatif, à vérifier par un notaire).',
        `<label>${esc(i18n('Dossier', {ctx: 'affaire'}))}<select data-dn2="case"><option value="">${esc(i18n('Chargement…'))}</option></select></label>${extra}`);
    const succInit = pane => { const s = pane.querySelector('[data-dn2="case"]'); if (!s) return;
        if (kiosk()) { s.innerHTML = `<option value="">${esc(i18n('Mode consultation : les dossiers ne se montrent pas'))}</option>`; return; }
        A().api('successoral', {op: 'list'}).then(d => { const l = d.items || []; s.innerHTML = l.length ? l.map(c => `<option value="${Number(c.id) || 0}">${esc([c.number, c.deceased || c.title].filter(Boolean).join(' — '))}</option>`).join('') : `<option value="">${esc(i18n('Aucun dossier de succession'))}</option>`; }).catch(() => { s.innerHTML = '<option value="">—</option>'; }); };
    const S = () => window.LCNDA_SUCC_CORE;
    async function succRun(pane, s, kind, title) {
        if (kiosk()) throw new Error('Mode consultation : les dossiers de succession ne se montrent pas.');
        const id = Number(val(pane, 'case')) || 0; if (!id) throw new Error('Choisis un dossier.');
        const D = await A().api('successoral', {op: 'get', id}); if (!D?.deceased_id || !D.graph) throw new Error('Ce dossier n’a pas encore de défunt.');
        const Rz = ext.successoral?.compute ? ext.successoral.compute(D) : S()?.compute(D.graph, {deceasedId: D.deceased_id, deathDate: D.death_iso || '', t: i18n});
        if (!Rz || Rz.error) throw new Error(Rz?.error || 'Calcul impossible.');
        s.rows = fromCompute(Rz); const dp = D.graph.persons?.[D.deceased_id];
        s.o = {...(s.o || {}), deceased: S()?.name ? S().name(dp) : String(D.deceased_id)};
        if (kind === 'n2devol') s.o.layout = val(pane, 'layout');
        if (kind === 'n2succflux') { const out = val(pane, 'out'); if (out === 'heirs') s.rows = s.rows.filter(r => r.role !== 'out'); }
        titleIf(s, kind, i18n(title + ' — {name}', {name: s.o.deceased}));
        return i18n('{n} personnes prises dans le dossier.', {n: s.rows.length});
    }
    APPS.n2succflux = app(() => succHtml('🌊 Un dossier de succession', sel('Personnes', 'out', [['', 'Les héritiers et les écartés'], ['heirs', 'Seulement ceux qui reçoivent']])), (pane, s) => succRun(pane, s, 'n2succflux', 'Flux de la succession'), succInit);
    APPS.n2devol = app(() => succHtml('⚖️ Un dossier de succession', sel('Présentation', 'layout', [['', 'Selon la place'], ['tree', 'Arbre de haut en bas'], ['list', 'Liste décalée']])), (pane, s) => succRun(pane, s, 'n2devol', 'Arbre de dévolution'), succInit);
    APPS.n2vie = app(() => box('🪪 Une personne de ta base', 'Ses chiffres clés, ses lieux, sa famille proche et ses grandes dates. Une fiche confidentielle n’est jamais prise ; en mode consultation, pas de personne vivante.', rootField('La personne')),
        async (pane, s) => { const r = await api({what: 'life', id: rootOf(pane), share: kiosk() ? '1' : ''});
            if (r.refused) throw new Error(r.refused === 'private' ? 'Fiche confidentielle : pas d’infographie.' : r.refused === 'living' ? 'Personne vivante : pas d’infographie en mode consultation.' : 'Personne introuvable.');
            const p = r.person; s.o = {...(s.o || {}), name: p.name, birth: p.birth, birthPlace: p.birth_place, death: p.death, deathPlace: p.death_place, living: !!p.living, age: p.age == null ? '' : String(p.age), jobs: p.jobs, children: String(p.children), sources: String(p.sources), media: String(p.media), places: String(p.places)};
            s.rows = (r.rows || []).map(x => ({date: x.date, label: x.label, place: x.place, lat: x.lat, lon: x.lon})); s.rels = (r.rels || []).map(x => ({role: x.role, name: x.name, years: x.years, note: x.note, pid: x.pid ? String(x.pid) : ''}));
            titleIf(s, 'n2vie', i18n('La vie de {name}', {name: p.name})); return i18n('{n} événements pris dans ta base.', {n: s.rows.length}); });

    /* ═════════ Exemples (noms inventés) ═════════ */
    const sampleImpasses = () => ({o: {title: i18n('Tes impasses')},
        rows: [[4, NONE_R, 1], [5, 'Enfant naturel, père inconnu', 1], [5, NONE_R, 2], [6, 'Registres détruits ou perdus', 3], [6, 'Mur : je bloque ici', 1], [6, NONE_R, 4], [7, 'Plus d’actes plus anciens', 6], [7, 'Enfant trouvé, parents inconnus', 2], [7, NONE_R, 9], [8, 'Plus d’actes plus anciens', 5], [8, 'Registres détruits ou perdus', 4], [8, NONE_R, 18]]
            .map(([gen, reason, n]) => ({gen: String(gen), reason, n: String(n), ids: ''})),
        gens: [[2, 2, 2], [3, 4, 4], [4, 8, 8], [5, 16, 15], [6, 30, 27], [7, 54, 46], [8, 92, 59]].map(([gen, possible, found]) => ({gen: String(gen), possible: String(possible), found: String(found)}))});
    const sampleSrcgen = () => ({o: {title: i18n('Mes sources par génération')}, rows: [[1, 1, 1, 0, 0, 1, 0, 0], [2, 2, 2, 0, 1, 2, 1, 1], [3, 4, 4, 0, 2, 3, 2, 1], [4, 8, 6, 2, 3, 5, 3, 2], [5, 15, 4, 9, 5, 6, 2, 3], [6, 27, 1, 19, 7, 3, 1, 4], [7, 46, 0, 28, 6, 0, 0, 5]]
        .map(([gen, found, ec, par, not, cens, mil, aut]) => ({gen: String(gen), found: String(found), ec: String(ec), par: String(par), not: String(not), cens: String(cens), mil: String(mil), aut: String(aut)}))});
    const sampleProgress = () => ({o: {title: i18n('Ta progression'), note: i18n('Sources : date du journal des changements.')}, rows: Array.from({length: 24}, (_, i) => {
        const y = 2025 + Math.floor((i + 0) / 12), m = (i % 12) + 1, w = Math.sin(i * 1.7) * .5 + 1;
        return {month: `${y}-${String(m).padStart(2, '0')}`, persons: String(Math.round((8 + i * 1.4) * w)), sources: String(Math.round((3 + i * .6) * w)), events: String(Math.round((14 + i * 2) * w)), media: String(Math.round((2 + (i % 5)) * w))}; })});
    const DNA_S = [['Paul MAZAUD', 1720, 'Paternel', 'Jeanne MAZAUD; Marc MAZAUD; Hugo MAZAUD'], ['Jeanne MAZAUD', 860, 'Paternel', 'Paul MAZAUD; Marc MAZAUD; Rose BESSE'], ['Marc MAZAUD', 410, 'Paternel', 'Paul MAZAUD; Jeanne MAZAUD; Hugo MAZAUD'], ['Hugo MAZAUD', 212, 'Paternel', 'Paul MAZAUD; Marc MAZAUD; Rose BESSE'],
        ['Rose BESSE', 148, 'Paternel', 'Jeanne MAZAUD; Hugo MAZAUD; Lucien BESSE'], ['Lucien BESSE', 96, 'Paternel', 'Rose BESSE'], ['Anne LACOMBE', 930, 'Maternel', 'Louis LACOMBE; Claire LACOMBE; Odile FAURE'], ['Louis LACOMBE', 388, 'Maternel', 'Anne LACOMBE; Claire LACOMBE'],
        ['Claire LACOMBE', 265, 'Maternel', 'Anne LACOMBE; Louis LACOMBE; Odile FAURE'], ['Odile FAURE', 120, 'Maternel', 'Anne LACOMBE; Claire LACOMBE; Bruno FAURE'], ['Bruno FAURE', 74, 'Maternel', 'Odile FAURE; Inès FAURE'], ['Inès FAURE', 51, 'Maternel', 'Bruno FAURE'],
        ['Luc DURAND', 330, '', 'Émile DURAND; Agnès DURAND'], ['Émile DURAND', 180, '', 'Luc DURAND; Agnès DURAND'], ['Agnès DURAND', 92, '', 'Luc DURAND; Émile DURAND'], ['Yves PETIT', 44, '', ''], ['Mona ROUX', 38, '', ''], ['Noé BLANC', 27, '', ''], ['Pia GIRARD', 19, '', ''], ['Léon MOREL', 12, '', '']];
    const sampleDnaNet = () => ({o: {title: i18n('Grappes de correspondances ADN'), labels: 10}, rows: DNA_S.map(([name, cm, side, shared]) => ({name, cm: String(cm), side, shared}))});
    const sampleCmHist = () => ({o: {title: i18n('Répartition des cM partagés')}, rows: [...DNA_S.map(([name, cm]) => ({name, cm: String(cm)})), ...[8, 9, 11, 13, 14, 16, 17, 18, 21, 22, 24, 26, 29, 31, 33, 36, 41, 47, 55, 63, 70, 85].map((cm, i) => ({name: i18n('Correspondance {n}', {n: i + 21}), cm: String(cm)}))]});
    const SUCC_S = [['1', 'Marie LACOMBE', '', 'spouse', '1/4', 'épouse', ''], ['2', 'Pierre MAZAUD', '', 'heir', '3/8', 'fils', ''], ['3', 'Louise MAZAUD', '', 'souche', '3/8', 'fille', 'morte en 2010'],
        ['4', 'Paul DURAND', '3', 'heir', '3/16', 'petit-fils', ''], ['5', 'Anne DURAND', '3', 'heir', '3/16', 'petite-fille', ''], ['6', 'Jacques MAZAUD', '', 'out', '0', 'fils', 'mort avant, sans descendant']];
    const sampleSucc = t => () => ({o: {title: i18n(t), deceased: 'Jean MAZAUD'}, rows: SUCC_S.map(([id, name, parent, role, share, kin, note]) => ({id, name, parent, role, share, kin: i18n(kin), note: note ? i18n(note) : ''}))});
    const sampleLife = () => ({o: {title: '', name: 'Jean MAZAUD', birth: '1818-03-12', birthPlace: 'Naves', death: '1884-11-02', deathPlace: 'Naves', jobs: i18n('bûcheron, tisserand'), sources: '9', media: '3'},
        rows: [['1818-03-12', 'Naissance', 'Naves', 45.31, 1.77], ['1836', 'Recensement', 'Naves', 45.31, 1.77], ['1842-06-01', 'Mariage', 'Chanteix', 45.32, 1.62], ['1845', 'Naissance de Pierre', 'Naves', 45.31, 1.77], ['1848', 'Naissance de Louise', 'Naves', 45.31, 1.77],
            ['1856', 'Profession', 'Tulle', 45.267, 1.77], ['1866', 'Recensement', 'Seilhac', 45.367, 1.712], ['1884-11-02', 'Décès', 'Naves', 45.31, 1.77]].map(([date, label, place, lat, lon]) => ({date, label: i18n(label), place, lat: String(lat), lon: String(lon)})),
        rels: [['Père', 'Antoine MAZAUD', '1790–1850', ''], ['Mère', 'Anne BESSE', '1795–?', ''], ['Conjoint', 'Marie LACOMBE', '1822–1899', '1842'], ['Enfant', 'Pierre MAZAUD', '1845–1916', ''], ['Enfant', 'Louise MAZAUD', '1848–1931', '']]
            .map(([role, name, years, note]) => ({role: i18n(role), name, years, note}))});

    /* ═════════ Les types ═════════ */
    const succUsage = () => { try { const c = JSON.parse(window.localStorage?.getItem('genealogie-usage') || 'null'); return Array.isArray(c?.usages) && c.usages.includes('successoral'); } catch (_) { return false; } };
    const SUCC_GRID = {key: 'rows', label: 'Les personnes (et qui les relie au défunt)', cols: [C('id', 'N°'), C('name', 'Nom'), C('parent', 'Venant de (n° ou nom ; vide = le défunt)'), C('role', 'Rôle', 'select', {choices: Object.entries(ROLES)}), C('share', 'Part (1/4, ⅜, 25 %)'), C('kin', 'Parenté'), C('note', 'Note')]};
    const SUCC_OPTS = [C('deceased', 'Le défunt'), C('total', 'Montant à partager (vide = parts seulement)', 'number'), C('unit', 'Unité du montant'), C('warn', 'Rappel « à vérifier par un notaire »', 'check', {def: true}),
        C('cSpouse', 'Couleur du conjoint', 'color', {def: '#e15759'}), C('cParent', 'Couleur des parents', 'color', {def: '#f28e2b'}), C('cSouche', 'Couleur d’une souche', 'color', {def: '#9aa3ad'}), C('cDead', 'Couleur du défunt', 'color', {def: '#3b4252'})];
    const NEW = {
        n2impasses: {icon: '🧱', label: 'Tes impasses (où l’arbre s’arrête, et pourquoi)', group: 'Ma recherche', render: impasses, legend: 'bottom', fromApp: APPS.n2impasses,
            help: 'Génération par génération, les parents qui manquent dans ton ascendance, colorés par la raison notée (branche fermée, mur) ; sinon « raison non notée ». Clic : la liste des personnes.',
            grids: [{key: 'rows', label: 'Les parents manquants', cols: [C('gen', 'Génération', 'number'), C('reason', 'Raison'), C('n', 'Parents manquants', 'number')]},
                {key: 'gens', label: 'Les générations (facultatif)', cols: [C('gen', 'Génération', 'number'), C('possible', 'Places possibles', 'number'), C('found', 'Ancêtres trouvés', 'number')]}],
            options: [C('scale', 'Longueur des barres', 'select', {choices: [['', 'Les manquants'], ['possible', 'Sur les places possibles']]}), C('cNone', 'Couleur « raison non notée »', 'color', {def: '#b8bec7'}), C('values', 'Écrire les nombres', 'check', {def: true}),
                C('barH', 'Épaisseur des barres', 'range', {min: 8, max: 40, def: 18}), C('summary', 'Phrase de résumé', 'check', {def: true}), H_OPT],
            sample: sampleImpasses},
        n2srcgen: {icon: '🗂️', label: 'Types de sources par génération (état civil, paroisses, notaires…)', group: 'Ma recherche', render: srcgen, noLegend: true, fromApp: APPS.n2srcgen,
            help: 'Un damier : les générations d’ancêtres × les sortes de sources. Plus la case est foncée, plus d’ancêtres de la génération ont une source de cette sorte.',
            grids: [{key: 'rows', label: 'Les générations', cols: [C('gen', 'Génération', 'number'), C('found', 'Ancêtres trouvés', 'number'), ...SRC.map(([k, l]) => C(k, l, 'number'))]}],
            options: [C('show', 'Dans les cases', 'select', {choices: [['', 'La part en % (et le nombre)'], ['count', 'Le nombre (et la part)']]}), C('cellH', 'Hauteur des cases', 'range', {min: 16, max: 60, def: 30}),
                ...SRC.map(([k, l, , c]) => C('c_' + k, `Couleur « ${l} »`, 'color', {def: c})), C('summary', 'Phrase sous le dessin', 'check', {def: true}), H_OPT],
            sample: sampleSrcgen},
        n2progres: {icon: '📈', label: 'Ta progression (ajouts de chaque mois)', group: 'Ma recherche', render: progress, legend: 'bottom', fromApp: APPS.n2progres,
            help: 'Chaque mois, ce que tu as ajouté (personnes, sources, actes, médias) en colonnes, et le total qui monte en courbe.',
            grids: [{key: 'rows', label: 'Les mois', cols: [C('month', 'Mois (2026-03)'), ...PROG.map(([k, l]) => C(k, l, 'number'))]}],
            options: [...PROG.map(([k, l]) => C('s_' + k, `Montrer « ${l} »`, 'check', {def: true})), C('cumul', 'Courbe du total cumulé', 'check', {def: true}), C('base', 'Déjà là avant le premier mois', 'number'),
                ...PROG.map(([k, l, c]) => C('c_' + k, `Couleur « ${l} »`, 'color', {def: c})), C('cCum', 'Couleur du total', 'color', {def: '#1d1d1f'}), C('note', 'Note sous le dessin'), H_OPT],
            sample: sampleProgress},
        n2adnres: {icon: '🕸️', label: 'Grappes de correspondances ADN (réseau)', group: 'ADN', render: dnaNet, legend: 'bottom', fromApp: APPS.n2adnres,
            help: 'Un rond par correspondance (plus gros = plus de cM), un trait entre deux correspondances en commun ; les grappes de couleur montrent souvent une même branche.',
            grids: [{key: 'rows', label: 'Les correspondances', cols: [C('name', 'Nom'), C('cm', 'cM partagés', 'number'), C('side', 'Côté'), C('shared', 'Correspondances en commun (noms séparés par ;)')]}],
            options: [C('method', 'Grappes', 'select', {choices: [['', 'Trouvées dans le réseau (toutes)'], ['leeds', 'Méthode de Leeds (90 à 400 cM)']]}), C('lo', 'Leeds : de', 'number', {unit: 'cM', def: 90, when: s => s.o?.method === 'leeds'}), C('hi', 'Leeds : à', 'number', {unit: 'cM', def: 400, when: s => s.o?.method === 'leeds'}),
                C('maxGroups', 'Leeds : groupes au plus', 'range', {min: 1, max: 12, def: 4, when: s => s.o?.method === 'leeds'}), C('min', 'Correspondances d’au moins', 'number', {unit: 'cM'}), C('max', 'Correspondances au plus', 'range', {min: 5, max: 400, def: 120}),
                C('labels', 'Noms écrits (les plus fortes)', 'range', {min: 0, max: 60, def: 12}), C('edges', 'Montrer les traits', 'check', {def: true}), C('dot', 'Taille des ronds', 'range', {min: 4, max: 30, def: 14}), C('cNone', 'Couleur « sans groupe »', 'color', {def: '#a3abb6'}), H_OPT],
            sample: sampleDnaNet},
        n2cmhist: {icon: '📊', label: 'Répartition des cM partagés (avec les parentés possibles)', group: 'ADN', render: cmHist, legend: 'bottom', fromApp: APPS.n2cmhist,
            help: 'Combien de correspondances dans chaque tranche de cM ; dessous, les fourchettes des parentés possibles (Shared cM Project, comme la règle des cM).',
            grids: [{key: 'rows', label: 'Les correspondances', cols: [C('name', 'Nom'), C('cm', 'cM partagés', 'number')]}],
            options: [C('scale', 'Échelle', 'select', {choices: [['', 'Logarithmique (les petites valeurs lisibles)'], ['lin', 'Linéaire']]}), C('step', 'Tranches de (échelle linéaire)', 'number', {unit: 'cM', def: 100, when: s => s.o?.scale === 'lin'}),
                C('overlay', 'Parentés dessous', 'select', {choices: [['', 'Les principales'], ['all', 'Toutes'], ['none', 'Aucune']]}), C('barColor', 'Couleur des barres', 'color', {def: '#4e79a7'}), C('bandColor', 'Couleur des fourchettes', 'color', {def: '#8a94a6'}), H_OPT],
            sample: sampleCmHist},
        n2succflux: {icon: '🌊', label: 'Flux de la succession (du défunt vers les héritiers)', group: 'Liens', render: succSankey, noLegend: true, fromApp: APPS.n2succflux, avail: succUsage,
            help: 'Du défunt vers chaque héritier, un ruban aussi large que sa part ; une souche (héritier mort avant) passe à ses descendants. Calcul de l’app, à vérifier par un notaire.',
            grids: [SUCC_GRID], options: [...SUCC_OPTS, H_OPT], sample: sampleSucc('Flux de la succession')},
        n2devol: {icon: '⚖️', label: 'Arbre de dévolution (qui hérite, et sa part)', group: 'Liens', render: devolTree, legend: 'bottom', fromApp: APPS.n2devol, avail: succUsage,
            help: 'Qui hérite, degré par degré : la part écrite sur chaque branche (½, ¼…), les souches représentées par leurs enfants. Calcul de l’app, à vérifier par un notaire.',
            grids: [SUCC_GRID], options: [C('layout', 'Présentation', 'select', {choices: [['', 'Selon la place'], ['tree', 'Arbre de haut en bas'], ['list', 'Liste décalée']]}), ...SUCC_OPTS], sample: sampleSucc('Arbre de dévolution')},
        n2vie: {icon: '🪪', label: 'Infographie d’une vie (affiche A4)', group: 'Généalogie', render: lifePoster, noLegend: true, fromApp: APPS.n2vie, print: {orientation: 'portrait'},
            help: 'Une affiche pour une personne : ses chiffres clés, ses lieux sur une petite carte, sa famille proche et ses grandes dates. À imprimer en A4 en hauteur.',
            grids: [{key: 'rows', label: 'Les événements', cols: [C('date', 'Date'), C('label', 'Événement'), C('place', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number')]},
                {key: 'rels', label: 'La famille proche', cols: [C('role', 'Lien (Père, Mère, Conjoint, Enfant)'), C('name', 'Nom'), C('years', 'Années'), C('note', 'Note (année du mariage)')]}],
            options: [C('name', 'Nom'), C('birth', 'Naissance (date)'), C('birthPlace', 'Lieu de naissance'), C('death', 'Décès (date)'), C('deathPlace', 'Lieu de décès'), C('age', 'Âge (vide = calculé)', 'number'), C('jobs', 'Métiers'),
                C('children', 'Enfants (vide = comptés)', 'number'), C('sources', 'Sources', 'number'), C('media', 'Médias', 'number'), C('accent', 'Couleur', 'color', {def: '#2f5d8a'}), C('a4', 'Forme d’une page A4 en hauteur', 'check', {def: true})],
            sample: sampleLife},
    };
    for (const [k, kind] of Object.entries(NEW)) { if (!K[k]) K[k] = kind; }

    // ⚖️ les deux diagrammes de succession : dans la galerie seulement en usage « Généalogiste successoral » (comme l'onglet Successions)
    const baseCatalog = ext.diagramCatalog;
    ext.diagramCatalog = (templates, opts) => {
        const list = (templates || []).filter(t => { const av = K[t.kind]?.avail; return typeof av !== 'function' || av(); });
        if (typeof baseCatalog === 'function') return baseCatalog(list, opts);
        const g = {}; list.forEach(t => { (g[t.group] = g[t.group] || []).push(t); }); return Object.entries(g);
    };

    // « Graphique » en tête de « Depuis l'app » : des points de départ tout prêts (heritage-diagram-graphique.js)
    const casePick = last => () => { const o = [...(document.querySelector('[data-dn2="case"]')?.options || [])].filter(x => x.value); return (last ? o[o.length - 1] : o[0])?.value || ''; };
    const parentOf = sosa => async () => { const id = startId(); if (!id) return []; const r = await api({what: 'life', id}); return (r.rels || []).filter(x => x.role === (sosa === 2 ? 'Père' : 'Mère') && x.pid).map(x => Number(x.pid)).slice(0, 1); };
    const G = (gens, side = '') => ({'[data-dn2="gens"]': String(gens), '[data-dn2="side"]': side});
    const PRESETS = {
        n2impasses: [['Toute l’ascendance (8 générations)', G(8)], ['Côté père (8 générations)', G(8, 'p')], ['Côté mère (8 générations)', G(8, 'm')], ['Le plus loin possible (14 générations)', G(14)]],
        n2srcgen: [['Mes ancêtres sur 4 générations', G(4)], ['Mes ancêtres sur 8 générations', G(8)], ['Côté père (6 générations)', G(6, 'p')], ['Côté mère (6 générations)', G(6, 'm')]],
        n2progres: [['Les 12 derniers mois', {'[data-dn2="months"]': '12'}], ['Les 24 derniers mois', {'[data-dn2="months"]': '24'}], ['Les 5 dernières années', {'[data-dn2="months"]': '60'}], ['Depuis le début', {'[data-dn2="months"]': '600'}]],
        n2adnres: [['Grappes trouvées dans le réseau', {'[data-dn2="method"]': '', '[data-dn2="min"]': ''}], ['Méthode de Leeds (90 à 400 cM)', {'[data-dn2="method"]': 'leeds', '[data-dn2="min"]': ''}], ['Les plus proches seulement (90 cM ou plus)', {'[data-dn2="method"]': '', '[data-dn2="min"]': '90'}]],
        n2cmhist: [['Toutes, échelle logarithmique', {'[data-dn2="scale"]': '', '[data-dn2="min"]': ''}], ['Toutes, échelle linéaire', {'[data-dn2="scale"]': 'lin', '[data-dn2="min"]': ''}], ['20 cM ou plus (sans les très petites)', {'[data-dn2="scale"]': '', '[data-dn2="min"]': '20'}]],
        n2succflux: [['Le dossier le plus récent', {'[data-dn2="case"]': casePick(false), '[data-dn2="out"]': ''}], ['Le dossier le plus récent, seulement ceux qui reçoivent', {'[data-dn2="case"]': casePick(false), '[data-dn2="out"]': 'heirs'}], ['Le dossier le plus ancien', {'[data-dn2="case"]': casePick(true), '[data-dn2="out"]': ''}]],
        n2devol: [['Le dossier le plus récent, en arbre', {'[data-dn2="case"]': casePick(false), '[data-dn2="layout"]': 'tree'}], ['Le dossier le plus récent, en liste', {'[data-dn2="case"]': casePick(false), '[data-dn2="layout"]': 'list'}], ['Le dossier le plus ancien', {'[data-dn2="case"]': casePick(true), '[data-dn2="layout"]': ''}]],
        n2vie: [['La personne de départ', {'pk:dn2_root': () => (startId() ? [startId()] : [])}], ['Son père', {'pk:dn2_root': parentOf(2)}], ['Sa mère', {'pk:dn2_root': parentOf(3)}]],
    };
    const panels = () => { const P = ext.diagramGraphique?.PANELS; if (!P) return false; Object.entries(PRESETS).forEach(([k, v]) => { if (!P[k]) P[k] = v; }); return true; };
    if (!panels() && typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', panels, {once: true});

    ext.diagramNouveaux2 = {PRESETS, KINDS: Object.keys(NEW), impassesData, srcCells, progressData, clusters, cmBins, succTree, succFlows, fromCompute, frac, fracText, lifeFigures, monthKey, succUsage, LOG_EDGES, SRC, PROG};
})();
