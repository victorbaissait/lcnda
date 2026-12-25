/* LCNDA — 🌱 Diagrammes « pousses » (mêmes outils que le lot 17 : ext.diagramLot17.H ; données serveur : lib/diagram_pousses.php) :
 *  Climat et ciel (🌦 Météo d'autrefois si installée, sinon le tableau ou l'exemple marqué « exemple ») :
 *   🧭 windrose    — Rose des vents : direction × classes de vitesse, toute l'année, un mois, ou les 12 mois en petites roses
 *                    (les packs 🌦 n'ont pas la direction du vent : le tableau ou l'exemple) ;
 *   🌡 climograph  — Climatogramme façon Walter-Lieth : la courbe des températures, les barres de pluie (2 mm pour 1 °C),
 *                    mois secs et mois humides ; 🌦 : les normales de la station la plus proche du lieu de la famille ;
 *   ▥ stripes     — Bandes du climat : une bande par année, du bleu au rouge, l'écart à une période de référence choisie
 *                    (séries de l'app assets/data/tq-climat.json, ou la station 🌦 la plus proche) ;
 *   🌀 tempspiral  — Spirale des températures : un tour par année, un point par jour (rayon = température, ou couleur) ;
 *   ☀ sunyear     — Le soleil sur l'année : lever, coucher et durée du jour, jour par jour (calcul NOAA, aucune donnée) ;
 *   🌕 moongrid    — Calendrier des lunes : les phases de chaque jour d'une année (window.LCNDA_LUNE si là, sinon un calcul court).
 *  Récit :
 *   🎗 minard      — Carte figurative façon Minard : un ruban dont la largeur suit une quantité le long d'un trajet (fond de carte et
 *                    habillage des cartes : ext.mapHabillage), et une deuxième mesure en courbe dessous, reliée aux points ;
 *   〰 storyline   — Fils de vies : une ligne par personne, les lignes se rejoignent quand les personnes sont au même lieu ;
 *   💬 annotline   — Courbe annotée : des bulles sur les points choisis (tableau, ou un clic sur un point de l'aperçu), prête pour l'affiche.
 *  Réseaux (groupe « Liens ») : 🐝 hiveplot (réseau en ruche), 🕸 edgebundle (liens en faisceaux), ◐ eulerprop (Euler à la bonne taille).
 *  Statistiques (groupe « Chiffres ») : 🧬 clusterheat (carte de chaleur triée, dendrogrammes), ⛰ kdecontour (courbes de niveau de densité),
 *   🌫 fanchart (incertitude en dégradé), 📈 sparktable (tableau à mini-courbes), ⬡ voronoitree (mosaïque de Voronoï pondérée),
 *   ✴ starglyphs (étoiles de comparaison) ; et ⚖ lorenz (heritage-diagram-lot17b.js) devient général : d'autres départs que les héritages.
 * « Partir des données » : la base (anim_people, sans fiche confidentielle ; un vivant n'est jamais pris : share=1 comme les exports),
 * api diagram_lot17&what=ppmeteo (station 🌦 la plus proche). Rien ne part sur Internet. Mode consultation et invités du wifi : on regarde
 * seulement (pas d'ajout de bulle d'un clic, rien d'enregistré). Les derniers choix d'allure de chaque sorte : « genealogie-diagram-pousses »
 * (💾 Réglages enregistrés). Essai : tests/test-diagrammes-pousses.js. API : LCNDA_EXT.diagramPousses.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender, L17 = ext.diagramLot17; if (!R?.KINDS || !L17) return;
    const K = R.KINDS, A = () => window.LCNDA_APP;
    const {i18n, esc, num, color, clamp, r1, r2, fmt, fmtV, axFmt, textW, cut, T, tip, rowsOf, str, C, empty, fold, mix, pick, hashN, rnd, INK, MUTED, LINE, ticks, wrap, lines, base, rootOf, sosaOf, km, appOf, PALETTE_OPT, getJson} = L17.H;
    const LS_KEY = 'genealogie-diagram-pousses', RAD = Math.PI / 180, ok = Number.isFinite;
    const kiosk = () => typeof document !== 'undefined' && (!!document.body?.classList?.contains?.('is-kiosk') || !!window.LCNDA_GUEST || !!document.documentElement?.classList?.contains?.('base-readonly'));
    const apiGet = async (what, extra = {}) => { if (!A()?.api) throw new Error(i18n('La base n’est pas chargée.')); return A().api('diagram_lot17', {what, share: '1', ...extra}); };
    const yw = v => fmt(Math.round(v), 0).replace(/\s/g, '');
    const pt = (x, y) => `${r1(x)} ${r1(y)}`;
    const MSHORT = () => ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'].map(m => i18n(m));
    const MLETTER = () => MSHORT().map(m => m.slice(0, 1).toUpperCase());
    let seq = 0; const uid = () => 'pp' + (++seq).toString(36);
    const listOf = v => String(v ?? '').split(/[;,\s]+/).map(num).filter(ok);

    /* ═════════ outils communs ═════════ */
    /** un cadre x/y avec ses graduations : {x(v), y(v), svg, L, top, pw, ph, lo, hi, bottom} */
    function plot(W, fs, xa, xb, ya, yb, {h = 220, xFmt = yw, yFmt = fmtV, yn = 5, right = 0, noX = false} = {}) {
        const ty = ticks(ya, yb, yn), lo = ty.lo, hi = ty.hi;
        const L = Math.max(fs * 2, ...ty.ticks.map(v => textW(yFmt(v), fs * .72))) + fs * .6, top = fs * .6, ph = h, pw = Math.max(40, W - L - fs * .8 - right);
        const x = v => L + (v - xa) / ((xb - xa) || 1) * pw, y = v => top + ph - (v - lo) / ((hi - lo) || 1) * ph;
        let s = `<rect x="${r1(L)}" y="${r1(top)}" width="${r1(pw)}" height="${r1(ph)}" fill="none" stroke="${LINE}"/>`;
        ty.ticks.forEach(v => { s += `<line x1="${r1(L)}" x2="${r1(L + pw)}" y1="${r1(y(v))}" y2="${r1(y(v))}" stroke="${LINE}" stroke-width=".6"/>` + T(L - fs * .3, y(v), yFmt(v), {anchor: 'end', size: fs * .72, fill: MUTED}); });
        if (!noX) ticks(xa, xb, W < 500 ? 4 : 7).ticks.filter(v => v >= xa - 1e-9 && v <= xb + 1e-9).forEach(v => { s += `<line x1="${r1(x(v))}" x2="${r1(x(v))}" y1="${r1(top + ph)}" y2="${r1(top + ph + fs * .3)}" stroke="${INK}"/>` + T(x(v), top + ph + fs * .9, xFmt(v), {size: fs * .72, fill: MUTED}); });
        s += `<line x1="${r1(L)}" x2="${r1(L + pw)}" y1="${r1(top + ph)}" y2="${r1(top + ph)}" stroke="${INK}"/>`;
        return {x, y, svg: s, L, top, pw, ph, lo, hi, bottom: top + ph + fs * 1.7};
    }
    /** une date écrite → [année, mois, jour] (1880-05-03, 03/05/1880, 3 mai 1880) */
    const MO = ['janv', 'fevr', 'mars', 'avr', 'mai', 'juin', 'juil', 'aout', 'sept', 'oct', 'nov', 'dec'];
    function ymd(v) {
        const s = fold(v); let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/), out = null;
        if (m) out = [+m[1], +m[2], +m[3]];
        else if ((m = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/))) out = [+m[3], +m[2], +m[1]];
        else if ((m = s.match(/^(\d{1,2})(?:er)?\s+([a-z]+)\.?\s+(\d{4})$/))) { const k = MO.findIndex(x => m[2].startsWith(x)); if (k >= 0) out = [+m[3], k + 1, +m[1]]; }
        if (!out) return null; const [y, mo, d] = out; if (mo < 1 || mo > 12 || d < 1 || d > new Date(Date.UTC(y, mo, 0)).getUTCDate()) return null; return out;
    }
    const jd0 = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5 + 2440587.5; // le jour julien à 0 h TU (calendrier grégorien)
    const doyOf = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 864e5);
    const yLen = y => ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365);
    const fromDoy = (y, i) => { const t = new Date(Date.UTC(y, 0, 1 + i)); return [t.getUTCMonth() + 1, t.getUTCDate()]; };
    const hm = mins => { if (!ok(mins)) return '—'; const t = Math.round(((mins % 1440) + 1440) % 1440); return `${Math.floor(t / 60)} h ${String(t % 60).padStart(2, '0')}`; };
    /** une couleur sur une échelle divergente (−1 → c0, 0 → blanc, 1 → c1) */
    const div = (t, c0, c1) => (t < 0 ? mix('#ffffff', c0, Math.min(1, -t)) : mix('#ffffff', c1, Math.min(1, t)));
    const polar = (cx, cy, r, aDeg) => [cx + r * Math.cos(aDeg * RAD), cy + r * Math.sin(aDeg * RAD)];
    /** 〰 la courbe « basis » (B-spline, comme d3.curveBasis) qui passe près des points */
    function basis(P) {
        if (P.length < 3) return P.map((p, i) => (i ? 'L' : 'M') + pt(p[0], p[1])).join('');
        let d = 'M' + pt(P[0][0], P[0][1]), [x0, y0] = P[0], [x1, y1] = P[1];
        const bez = (x, y) => { d += `C${pt((2 * x0 + x1) / 3, (2 * y0 + y1) / 3)} ${pt((x0 + 2 * x1) / 3, (y0 + 2 * y1) / 3)} ${pt((x0 + 4 * x1 + x) / 6, (y0 + 4 * y1 + y) / 6)}`; };
        d += 'L' + pt((5 * x0 + x1) / 6, (5 * y0 + y1) / 6);
        for (let i = 2; i < P.length; i++) { const [x, y] = P[i]; bez(x, y); x0 = x1; y0 = y1; x1 = x; y1 = y; }
        bez(x1, y1); d += 'L' + pt(x1, y1); return d;
    }
    const polyArea = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };
    const centroid = P => { let a = 0, cx = 0, cy = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], c = p[0] * q[1] - q[0] * p[1]; a += c; cx += (p[0] + q[0]) * c; cy += (p[1] + q[1]) * c; } return Math.abs(a) < 1e-12 ? P[0] : [cx / (3 * a), cy / (3 * a)]; };
    const pathOf = P => P.map((p, i) => (i ? 'L' : 'M') + pt(p[0], p[1])).join('') + 'Z';

    /* ═════════ 💾 les derniers choix d'allure (Réglages enregistrés) ═════════ */
    const saved = k => { try { const v = JSON.parse(localStorage.getItem(LS_KEY) || '{}'); return v && typeof v[k] === 'object' && !Array.isArray(v[k]) ? v[k] : {}; } catch (_) { return {}; } };
    const withSaved = (k, s) => ({...s, o: {...(s.o || {}), ...saved(k)}});
    const STYLE_T = new Set(['color', 'select', 'check', 'range']);
    function keep(k, api) {
        if (kiosk()) return;
        try { const o = api.spec().o || {}, out = {}; (K[k]?.options || []).forEach(x => { if (STYLE_T.has(x.type) && !/^hb/.test(x.k) && o[x.k] !== undefined && o[x.k] !== '') out[x.k] = o[x.k]; });
            const all = JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; all[k] = out; localStorage.setItem(LS_KEY, JSON.stringify(all)); } catch (_) {}
    }

    /* ═════════ la famille dans la base (jamais un vivant, jamais une fiche confidentielle) ═════════ */
    async function fam() { const D = await base(), P = D.people.filter(p => !D.isLiving(p)), ok1 = new Set(P.map(p => p.id)); return {D, P, ev: D.events.filter(e => ok1.has(e[0])), ok1}; }
    /** le lieu de la famille : la naissance de la personne de départ, sinon le lieu le plus noté */
    async function famPlace() {
        const {D, ev} = await fam(), r = D.byId.get(D.startId), first = r && !D.isLiving(r) && r.bp && D.ll(r.bp) ? r.bp : null;
        let best = first; if (!best) { const n = new Map(); ev.forEach(e => { if (D.ll(e[3])) n.set(e[3], (n.get(e[3]) || 0) + 1); }); best = [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]; }
        if (!best) throw new Error(i18n('Aucun lieu de la famille n’est placé sur la carte (latitude, longitude).'));
        const [lat, lon] = D.ll(best); return {name: D.placeName(best), lat, lon};
    }
    async function meteo(mode, extra = {}) {
        const pl = await famPlace(), r = await apiGet('ppmeteo', {lat: pl.lat.toFixed(4), lon: pl.lon.toFixed(4), mode, ...extra});
        if (!r?.installed) throw new Error(i18n('La Météo d’autrefois n’est pas installée (Réglages → 🌦 Météo d’autrefois). Garde l’exemple, ou remplis le tableau.'));
        if (!r.station || !(r.rows || []).length) throw new Error(i18n('Aucune station de la Météo d’autrefois près de {p}.', {p: pl.name}));
        return {...r, place: pl};
    }
    const stationSrc = r => i18n('Météo d’autrefois : station {s} ({km} km de {p})', {s: r.station.name, km: fmt(r.station.km, 0), p: r.place.name});

    /* ═════════ 🧭 Rose des vents ═════════ */
    const DIRS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
    const dirOf = v => { const s = String(v ?? '').trim().toUpperCase().replace(/W/g, 'O'); const i = DIRS.indexOf(s); if (i >= 0) return i * 22.5; const n = num(v); return ok(n) ? ((n % 360) + 360) % 360 : NaN; };
    function windrose(spec, W, fs) {
        const o = spec.o || {}, nS = String(o.sectors) === '8' ? 8 : 16, cls = listOf(o.classes ?? '10, 20, 30, 50').filter(v => v > 0).sort((a, b) => a - b).slice(0, 6), nC = cls.length + 1;
        const rows = rowsOf(spec).map(r => ({m: Math.round(num(r.month)), d: dirOf(r.dir), s: num(r.speed), n: String(r.count ?? '').trim() === '' ? 1 : num(r.count)})).filter(r => ok(r.d) && ok(r.s) && r.s >= 0 && ok(r.n) && r.n > 0);
        if (!rows.length) return empty(W, fs, 'Ajoute des relevés : le mois, la direction du vent (N, NE… ou en degrés), la vitesse (km/h) et combien de fois.');
        const c0 = color(o.lowColor, '#9ecae1'), c1 = color(o.highColor, '#08306b'), cc = k => mix(c0, c1, nC > 1 ? k / (nC - 1) : 1), clsOf = s => { let k = 0; while (k < cls.length && s >= cls[k]) k++; return k; };
        const unit = str(o.unit, 12) || 'km/h', MS = MSHORT();
        const panels = o.by === 'months' ? Array.from({length: 12}, (_, i) => i + 1).filter(m => rows.some(r => r.m === m)) : [num(o.month) >= 1 && num(o.month) <= 12 ? Math.round(num(o.month)) : 0];
        const rose = (m, cx, cy, Rr, small) => {
            const L = rows.filter(r => !m || r.m === m), tot = L.reduce((s, r) => s + r.n, 0); if (!tot) return T(cx, cy, i18n('Aucun relevé'), {size: fs * .75, fill: MUTED});
            const cnt = Array.from({length: nS}, () => new Array(nC).fill(0)); L.forEach(r => { cnt[Math.round(r.d / (360 / nS)) % nS][clsOf(r.s)] += r.n; });
            const pct = cnt.map(a => a.map(v => v / tot * 100)), mx = Math.max(...pct.map(a => a.reduce((s, v) => s + v, 0))) || 1, tk = ticks(0, mx, 3);
            let s = ''; tk.ticks.filter(v => v > 0).forEach(v => { s += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(Rr * v / tk.hi)}" fill="none" stroke="${LINE}" stroke-width=".6"/>` + (small ? '' : T(cx + 2, cy - Rr * v / tk.hi - fs * .35, `${fmt(v, 0)} %`, {anchor: 'start', size: fs * .62, fill: MUTED})); });
            const hw = 360 / nS / 2 * .86;
            pct.forEach((a, i) => { let c = 0; const ac = i * 360 / nS - 90; a.forEach((v, k) => { if (!v) return; const r0 = Rr * c / tk.hi, r2_ = Rr * (c + v) / tk.hi; c += v;
                const [ax, ay] = polar(cx, cy, r0, ac - hw), [bx, by] = polar(cx, cy, r2_, ac - hw), [ex, ey] = polar(cx, cy, r2_, ac + hw), [fx, fy] = polar(cx, cy, r0, ac + hw);
                s += `<path data-pp-sector="${i}-${k}" d="M${pt(ax, ay)}L${pt(bx, by)}A${r1(r2_)} ${r1(r2_)} 0 0 1 ${pt(ex, ey)}L${pt(fx, fy)}${r0 > .1 ? `A${r1(r0)} ${r1(r0)} 0 0 0 ${pt(ax, ay)}` : ''}Z" fill="${cc(k)}" stroke="${INK}" stroke-width=".4">${tip(`${DIRS[Math.round(i * 16 / nS) % 16]} · ${fmt(v, 1)} %`)}</path>`; });
                if (!small && a.some(v => v)) s += `<g data-pp-dir="${i}" data-pct="${r1(a.reduce((x, v) => x + v, 0))}"></g>`; });
            ['N', 'E', 'S', 'O'].forEach((d, i) => { const [x, y] = polar(cx, cy, Rr + fs * .7, i * 90 - 90); s += T(x, y, i18n(d), {size: fs * (small ? .62 : .8), weight: 700}); });
            return s + (small ? T(cx, cy + Rr + fs * 1.5, MS[m - 1] || '', {size: fs * .8, weight: 700}) : '');
        };
        let svg = '', h;
        if (panels.length > 1 || o.by === 'months') { const cols = W >= 640 ? 4 : W >= 470 ? 3 : 2, cw = W / cols, Rr = Math.max(fs * 2, cw / 2 - fs * 1.3), ch = 2 * Rr + fs * 3.6;
            panels.forEach((m, i) => { svg += `<g data-pp-month="${m}">${rose(m, (i % cols) * cw + cw / 2, Math.floor(i / cols) * ch + Rr + fs * 1.1, Rr, true)}</g>`; }); h = Math.ceil(panels.length / cols) * ch; }
        else { const Rr = Math.min(W / 2 - fs * 2, 210); svg = rose(panels[0], W / 2, Rr + fs * 1.4, Rr, false); h = 2 * Rr + fs * 3; if (panels[0]) svg += T(W / 2, h - fs * .4, MS[panels[0] - 1], {size: fs * .9, weight: 700}); }
        const legend = Array.from({length: nC}, (_, k) => ({label: k === 0 ? `< ${fmt(cls[0] ?? 0, 0)} ${unit}` : k === nC - 1 ? `≥ ${fmt(cls[k - 1], 0)} ${unit}` : `${fmt(cls[k - 1], 0)}–${fmt(cls[k], 0)} ${unit}`, color: cc(k)}));
        return {h: h + fs * .5, svg, legend, desc: i18n('Rose des vents : {n} relevés.', {n: fmt(rows.reduce((s, r) => s + r.n, 0), 0)})};
    }
    const sampleWind = () => { const r = rnd('vents'), rows = [], pref = [247.5, 270, 225, 292.5, 0, 22.5, 202.5];
        for (let m = 1; m <= 12; m++) for (let k = 0; k < 26; k++) { const d = pref[Math.floor(r() ** 1.6 * pref.length)], winter = m <= 3 || m >= 11, s = Math.round(r() * (winter ? 55 : 35) + 3);
            rows.push({month: String(m), dir: DIRS[Math.round(d / 22.5) % 16], speed: String(s), count: String(1 + Math.floor(r() * 3))}); }
        return {o: {title: i18n('D’où venait le vent ? (exemple inventé)'), classes: '10, 20, 30, 50'}, rows}; };

    /** 🧭 des « vents » de la famille (les packs de la Météo d'autrefois n'ont pas la direction du vent) : la direction et la distance d'un déplacement —
     *  moves : du lieu de naissance au lieu de décès ; gens : du lieu de naissance du père (sinon de la mère) à celui de l'enfant. La « vitesse » est la distance en km. */
    const bearing = (a, b) => { const r = Math.PI / 180, y = Math.sin((b[1] - a[1]) * r) * Math.cos(b[0] * r), x = Math.cos(a[0] * r) * Math.sin(b[0] * r) - Math.sin(a[0] * r) * Math.cos(b[0] * r) * Math.cos((b[1] - a[1]) * r); return ((Math.atan2(y, x) / r) + 360) % 360; };
    async function windFrom(spec, key) {
        const {D, P} = await fam(), rows = [], ok1 = new Set(P.map(p => p.id));
        P.forEach(p => {
            const par = key === 'gens' ? [p.fa, p.mo].map(id => ok1.has(id) ? D.byId.get(id) : null).find(x => x && x.bp && D.ll(x.bp)) : p;
            const a = par && (key === 'gens' ? par.bp : p.bp), b = key === 'gens' ? p.bp : p.dp, A = a && D.ll(a), B = b && D.ll(b);
            if (!A || !B || a === b) return; const d = km(A, B); if (d < 1) return;
            const m = ymd((key === 'gens' ? p.bt : p.dt) || '')?.[1];
            rows.push({month: m ? String(m) : '', dir: DIRS[Math.round(bearing(A, B) / 22.5) % 16], speed: String(Math.round(d)), count: '1'});
        });
        if (!rows.length) throw new Error(i18n(key === 'gens' ? 'Aucun enfant né ailleurs que son père ou sa mère, avec les deux lieux placés sur la carte.' : 'Aucune personne morte ailleurs que là où elle est née, avec les deux lieux placés sur la carte.'));
        return {...spec, rows: rows.slice(0, 5000), o: {...(spec.o || {}), title: i18n(key === 'gens' ? 'D’une génération à l’autre : dans quelle direction, à quelle distance' : 'De la naissance au décès : dans quelle direction, à quelle distance'), classes: '5, 20, 50, 100', unit: 'km'}};
    }

    /* ═════════ 🌡 Climatogramme ═════════ */
    function climograph(spec, W, fs) {
        const o = spec.o || {}, M = Array.from({length: 12}, () => ({t: NaN, p: NaN}));
        rowsOf(spec).forEach(r => { const m = Math.round(num(r.month)); if (m >= 1 && m <= 12) { const t = num(r.temp), p = num(r.rain); if (ok(t)) M[m - 1].t = t; if (ok(p) && p >= 0) M[m - 1].p = p; } });
        if (M.filter(x => ok(x.t) || ok(x.p)).length < 2) return empty(W, fs, 'Ajoute les 12 mois : la température moyenne (°C) et la pluie (mm).');
        const comp = o.compress !== false, pp = p => (!ok(p) ? NaN : comp && p > 100 ? 100 + (p - 100) / 10 : p), pInv = v => (comp && v > 100 ? 100 + (v - 100) * 10 : v);
        const tv = M.map(x => x.t).filter(ok), pv = M.map(x => pp(x.p)).filter(ok), tlo = Math.min(0, ...tv), thi = Math.max(10, ...tv, ...pv.map(v => v / 2));
        const cT = color(o.tempColor, '#c0392b'), cP = color(o.rainColor, '#2a6fdb'), H = clamp(W * .5, 170, 340);
        const G = plot(W, fs, 0, 12, tlo, thi, {h: H, yFmt: v => `${fmt(v, 0)}°`, right: fs * 2.6, noX: true});
        const x = i => G.L + (i + .5) / 12 * G.pw, y = G.y, MS = W < 520 ? MLETTER() : MSHORT();
        let svg = G.svg;
        ticks(tlo, thi, 5).ticks.filter(v => v >= 0 && v <= G.hi).forEach(v => { svg += T(G.L + G.pw + fs * .3, y(v), `${fmt(pInv(v * 2), 0)}`, {anchor: 'start', size: fs * .72, fill: cP}); });
        svg += T(G.L + G.pw + fs * .3, G.top - fs * .1, 'mm', {anchor: 'start', size: fs * .7, fill: cP}) + T(G.L - fs * .3, G.top - fs * .1, '°C', {anchor: 'end', size: fs * .7, fill: cT});
        const bw = G.pw / 12 * .55;
        if (o.zones !== false) for (let i = 0; i < 11; i++) { const a = M[i], b = M[i + 1]; if (![a.t, b.t, pp(a.p), pp(b.p)].every(ok)) continue;
            const d0 = a.t - pp(a.p) / 2, d1 = b.t - pp(b.p) / 2, seg = (xa, ta, pa, xb, tb, pb, dry) => `<path d="M${pt(xa, y(ta))}L${pt(xb, y(tb))}L${pt(xb, y(pb))}L${pt(xa, y(pa))}Z" fill="${dry ? '#e0a526' : cP}" fill-opacity="${dry ? .45 : .14}" data-pp-zone="${dry ? 'dry' : 'wet'}"/>`;
            if (d0 * d1 >= 0) svg += seg(x(i), a.t, pp(a.p) / 2, x(i + 1), b.t, pp(b.p) / 2, d0 + d1 > 0);
            else { const f = d0 / (d0 - d1), xm = x(i) + f * (x(i + 1) - x(i)), tm = a.t + f * (b.t - a.t); svg += seg(x(i), a.t, pp(a.p) / 2, xm, tm, tm, d0 > 0) + seg(xm, tm, tm, x(i + 1), b.t, pp(b.p) / 2, d1 > 0); } }
        M.forEach((m, i) => { svg += `<g data-pp-month="${i + 1}"${ok(m.t) ? ` data-t="${m.t}"` : ''}${ok(m.p) ? ` data-p="${m.p}"` : ''}>${tip(`${MSHORT()[i]} : ${ok(m.t) ? fmt(m.t, 1) + ' °C' : '—'} · ${ok(m.p) ? fmt(m.p, 0) + ' mm' : '—'}`)}`;
            if (ok(m.p)) svg += `<rect x="${r1(x(i) - bw / 2)}" y="${r1(y(pp(m.p) / 2))}" width="${r1(bw)}" height="${r1(Math.max(0, y(0) - y(pp(m.p) / 2)))}" fill="${cP}" fill-opacity=".75" stroke="${INK}" stroke-width=".5"/>`;
            svg += T(x(i), G.top + G.ph + fs * .9, MS[i], {size: fs * .72, fill: MUTED}) + '</g>'; });
        const tp = M.map((m, i) => (ok(m.t) ? [x(i), y(m.t)] : null)).filter(Boolean);
        svg += `<polyline points="${tp.map(p => pt(p[0], p[1])).join(' ')}" fill="none" stroke="${cT}" stroke-width="2.6"/>` + tp.map(p => `<rect x="${r1(p[0] - 2.5)}" y="${r1(p[1] - 2.5)}" width="5" height="5" fill="${cT}"/>`).join('');
        if (comp && M.some(m => m.p > 100)) svg += `<line x1="${r1(G.L)}" x2="${r1(G.L + G.pw)}" y1="${r1(y(50))}" y2="${r1(y(50))}" stroke="${cP}" stroke-dasharray="4 3"/>`;
        const ta = tv.length ? tv.reduce((s, v) => s + v, 0) / tv.length : NaN, ps = M.reduce((s, m) => s + (ok(m.p) ? m.p : 0), 0), dry = M.filter(m => ok(m.t) && ok(m.p) && m.t > pp(m.p) / 2).length;
        const head = [str(o.place, 60), str(o.period, 30)].filter(Boolean).join(' · '), sum = i18n('{t} °C en moyenne · {p} mm par an · {n} mois secs', {t: fmt(ta, 1), p: fmt(ps, 0), n: String(dry)});
        svg += lines(W / 2, G.bottom + fs * .6, wrap((head ? head + ' — ' : '') + sum, W * .95, fs * .82, 2), fs * .82, {weight: 700});
        return {h: G.bottom + fs * 2.4, svg, legend: [{label: i18n('Température (°C)'), color: cT}, {label: i18n('Pluie (mm) : 2 mm pour 1 °C'), color: cP}, ...(o.zones !== false ? [{label: i18n('Mois sec (la courbe passe au-dessus des barres)'), color: '#e0a526'}] : [])], desc: sum};
    }
    const sampleClim = () => ({o: {title: i18n('Le climat de Murat (exemple, valeurs approchées)'), place: 'Murat', period: '1991–2020'},
        rows: [[1.6, 104], [2.6, 87], [5, 84], [7.3, 97], [11.2, 111], [14.7, 88], [17.3, 68], [16.9, 82], [13.6, 91], [10, 108], [5.2, 107], [2.5, 118]].map(([t, p], i) => ({month: String(i + 1), temp: String(t), rain: String(p)}))});
    async function climFrom(spec) { const r = await meteo('normals'); return {...spec, rows: r.rows.map(x => ({month: String(x.month), temp: x.temp ?? '', rain: x.rain ?? ''})), o: {...(spec.o || {}), title: i18n('Le climat autour de {p}', {p: r.place.name}), place: r.station.name, period: `${r.from}–${r.to}`, source: stationSrc(r)}}; }

    /* ═════════ ▥ Bandes du climat ═════════ */
    function stripes(spec, W, fs) {
        const o = spec.o || {}, m = new Map(); rowsOf(spec).forEach(r => { const y = Math.round(num(r.year)), v = num(r.value); if (ok(y) && ok(v) && y > -3000 && y < 3000) m.set(y, v); });
        if (m.size < 3) return empty(W, fs, 'Ajoute au moins trois années : l’année et la température (ou l’écart).');
        const ys = [...m.keys()].sort((a, b) => a - b), a = ys[0], b = ys.at(-1);
        let ra = Math.round(num(o.refFrom)), rb = Math.round(num(o.refTo)); if (!ok(ra) || !ok(rb) || rb < ra || !ys.some(y => y >= ra && y <= rb)) { ra = a; rb = Math.min(b, a + 29); }
        const ref = ys.filter(y => y >= ra && y <= rb).map(y => m.get(y)), mean = ref.reduce((s, v) => s + v, 0) / ref.length, an = new Map(ys.map(y => [y, m.get(y) - mean]));
        const rng = num(o.range) > 0 ? num(o.range) : Math.max(.1, ...[...an.values()].map(Math.abs)), c0 = color(o.coldColor, '#08306b'), c1 = color(o.hotColor, '#67000d');
        const H = clamp(W * .32, 110, 280), bw = W / (b - a + 1);
        let svg = `<rect width="${r1(W)}" height="${r1(H)}" fill="#e8e8e8"/>`;
        const AX = ext.animeConstruit, Y1 = AX?.an(o) ?? null, seen = y => (Y1 === null ? 1 : clamp(Y1 - y + 1, 0, 1)); // 🎬 l'année lue (o.__an) : une bande après l'autre
        if (Y1 !== null) { const y = ys.filter(v => v <= Y1 + 1e-6).at(-1); if (ok(y)) AX.say(`${y} : ${an.get(y) >= 0 ? '+' : ''}${fmt(an.get(y), 1)} °C`); }
        ys.forEach(y => { const v = an.get(y), k = seen(y); if (k <= 0) return; svg += `<rect data-pp-year="${y}" data-anom="${r2(v)}" x="${r2((y - a) * bw)}" y="0" width="${r2((bw + .4) * k)}" height="${r1(H)}" fill="${div(v / rng, c0, c1)}">${tip(`${y} : ${v >= 0 ? '+' : ''}${fmt(v, 2)} °C`)}</rect>`; });
        if (o.line) { const yy = v => H / 2 - v / rng * H * .45; svg += `<polyline points="${(Y1 === null ? ys : ys.filter(y => y <= Y1 + 1e-6)).map(y => pt((y - a + .5) * bw, yy(an.get(y)))).join(' ')}" fill="none" stroke="${INK}" stroke-width="1.6"/>`; }
        let h = H;
        if (o.labels !== false) { const tk = ticks(a, b, W < 500 ? 4 : 8); tk.ticks.filter(v => v >= a && v <= b).forEach(v => { svg += `<line x1="${r1((v - a + .5) * bw)}" x2="${r1((v - a + .5) * bw)}" y1="${r1(H)}" y2="${r1(H + fs * .3)}" stroke="${INK}"/>` + T((v - a + .5) * bw, H + fs * .95, yw(v), {size: fs * .72, fill: MUTED}); }); h += fs * 1.7; }
        const sc = Array.from({length: 9}, (_, i) => i / 4 - 1), kw = Math.min(W * .6, 300), kx = (W - kw) / 2;
        sc.forEach((t, i) => { svg += `<rect x="${r1(kx + i * kw / 9)}" y="${r1(h)}" width="${r1(kw / 9 + .3)}" height="${r1(fs * .7)}" fill="${div(t, c0, c1)}"/>`; });
        svg += `<rect x="${r1(kx)}" y="${r1(h)}" width="${r1(kw)}" height="${r1(fs * .7)}" fill="none" stroke="${INK}"/>` + T(kx, h + fs * 1.4, `−${fmt(rng, 1)} °C`, {anchor: 'start', size: fs * .7, fill: MUTED}) + T(kx + kw, h + fs * 1.4, `+${fmt(rng, 1)} °C`, {anchor: 'end', size: fs * .7, fill: MUTED});
        const sum = i18n('Écart de chaque année à la moyenne de {a}–{b} ({m} °C) ; source : {s}', {a: String(ra), b: String(rb), m: fmt(mean, 2), s: str(o.source, 120) || i18n('le tableau')});
        svg += lines(W / 2, h + fs * 2.8, wrap(sum, W * .95, fs * .75, 2), fs * .75, {fill: MUTED});
        return {h: h + fs * 4.2, svg, legend: [], desc: sum};
    }
    /** 🎬 de la première à la dernière année */
    const TIME_AT = (s, y) => ({...s, o: {...(s.o || {}), __an: y, __year: y}});
    const stripesTime = {continu: true, at: TIME_AT, range: spec => { const L = rowsOf(spec).filter(r => ok(num(r.year)) && ok(num(r.value))).map(r => Math.round(num(r.year))).filter(y => y > -3000 && y < 3000); return L.length < 3 ? [] : [Math.min(...L), Math.max(...L)]; }};
    const sampleStripes = () => { const r = rnd('bandes'), rows = []; for (let y = 1850; y <= 2024; y++) { const t = 10.6 + (y > 1980 ? (y - 1980) * .035 : 0) + (y > 1900 ? (y - 1900) * .004 : 0) + (r() - .5) * .9; rows.push({year: String(y), value: String(r2(t))}); }
        return {o: {title: i18n('Bandes du climat (exemple inventé)'), refFrom: 1961, refTo: 1990, source: i18n('exemple inventé')}, rows}; };
    async function stripesFrom(spec, key) {
        if (key === 'meteo') { const r = await meteo('years'); return {...spec, rows: r.rows.map(x => ({year: String(x.year), value: String(x.t)})), o: {...(spec.o || {}), title: i18n('Le climat à {s}, année après année', {s: r.station.name}), source: stationSrc(r)}}; }
        const id = key.split(':')[1], J = await getJson('assets/data/tq-climat.json'), S = J?.series?.[id]; if (!S) throw new Error(i18n('Données absentes de l’app.'));
        const rows = S.v.map((v, i) => (v === null ? null : {year: String(S.y0 + i), value: String(v)})).filter(Boolean);
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Le climat en {n}, année après année', {n: i18n(S.n)}), refFrom: 1961, refTo: 1990, source: String(J.note || '').slice(0, 160) || 'tq-climat'}};
    }

    /* ═════════ 🌀 Spirale des températures ═════════ */
    function tempspiral(spec, W, fs) {
        const o = spec.o || {}, pts = [];
        rowsOf(spec, 'rows', 12000).forEach(r => { const d = ymd(r.date), t = num(r.temp); if (d && ok(t)) pts.push({y: d[0], i: doyOf(...d), t}); });
        if (pts.length < 10) return empty(W, fs, 'Ajoute des températures jour par jour : une date (1880-05-03) et une température (°C).');
        const years = [...new Set(pts.map(p => p.y))].sort((a, b) => a - b).slice(-30), Y = new Set(years), P = pts.filter(p => Y.has(p.y));
        const tl = Math.min(...P.map(p => p.t)), th = Math.max(...P.map(p => p.t)), Rr = Math.min(W / 2 - fs * 1.6, 230), cx = W / 2, cy = Rr + fs * 1.4, r0 = Rr * .18;
        const cOld = color(o.oldColor, '#4e79a7'), cNew = color(o.newColor, '#e15759'), cCold = color(o.coldColor, '#2166ac'), cHot = color(o.hotColor, '#b2182b'), spiral = o.layout === 'spiral';
        // 🎬 le jour lu (o.__an) : la courbe s'enroule jusque-là, l'échelle ne bouge pas
        const AX = ext.animeConstruit, Y1 = AX?.an(o) ?? null, seen = p => Y1 === null || p.y + (p.i + .5) / yLen(p.y) <= Y1 + 1e-9;
        if (Y1 !== null) { const y = Math.floor(Y1 + 1e-9), [m, d] = fromDoy(y, Math.min(yLen(y) - 1, Math.floor((Y1 - y) * yLen(y)))); AX.say(`${d} ${MSHORT()[m - 1]} ${y}`); }
        const ang = p => (p.i + .5) / yLen(p.y) * 360 - 90, yc = y => (years.length > 1 ? mix(cOld, cNew, years.indexOf(y) / (years.length - 1)) : cNew);
        let svg = '';
        MSHORT().forEach((m, k) => { const [x1, y1] = polar(cx, cy, Rr, k * 30 - 90), [lx, ly] = polar(cx, cy, Rr + fs * .8, k * 30 + 15 - 90); svg += `<line x1="${r1(cx)}" y1="${r1(cy)}" x2="${r1(x1)}" y2="${r1(y1)}" stroke="${LINE}" stroke-width=".6"/>` + T(lx, ly, W < 520 ? MLETTER()[k] : m, {size: fs * .7, fill: MUTED}); });
        if (spiral) { const band = (Rr - r0) / years.length, rad = p => r0 + (years.indexOf(p.y) + (p.i + .5) / yLen(p.y)) * band, dot = clamp(band * .45, 1, 4);
            P.forEach(p => { if (!seen(p)) return; const [x, y] = polar(cx, cy, rad(p), ang(p)); svg += `<rect data-pp-day="${p.y}-${p.i}" x="${r1(x - dot / 2)}" y="${r1(y - dot / 2)}" width="${r1(dot)}" height="${r1(dot)}" fill="${div((p.t - (tl + th) / 2) / ((th - tl) / 2 || 1), cCold, cHot)}"/>`; });
            [years[0], years.at(-1)].forEach((y, k) => { if (Y1 !== null && y > Y1) return; const [x, yy] = polar(cx, cy, r0 + (years.indexOf(y) + .02) * band, -90); svg += T(x + 3, yy - fs * .4, String(y), {anchor: 'start', size: fs * .68, weight: 700}); }); }
        else { const rad = t => r0 + (t - tl) / ((th - tl) || 1) * (Rr - r0); ticks(tl, th, 4).ticks.filter(v => v >= tl && v <= th).forEach(v => { svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(rad(v))}" fill="none" stroke="${LINE}" stroke-width=".6"/>` + T(cx + 3, cy - rad(v) - fs * .3, `${fmt(v, 0)}°`, {anchor: 'start', size: fs * .62, fill: MUTED}); });
            years.forEach(y => { const L = P.filter(p => p.y === y && seen(p)).sort((a, b) => a.i - b.i); if (!L.length) return; svg += `<g data-pp-turn="${y}">${tip(String(y))}<polyline points="${L.map(p => pt(...polar(cx, cy, rad(p.t), ang(p)))).join(' ')}" fill="none" stroke="${yc(y)}" stroke-width="${o.dots ? .5 : 1.3}" stroke-opacity=".85"/>`;
                if (o.dots) L.forEach(p => { const [x, yy] = polar(cx, cy, rad(p.t), ang(p)); svg += `<rect x="${r1(x - 1)}" y="${r1(yy - 1)}" width="2" height="2" fill="${yc(y)}"/>`; }); svg += '</g>'; });
            if (Y1 !== null) { const p = P.filter(seen).sort((a, b) => a.y - b.y || a.i - b.i).at(-1); if (p) { const [x, yy] = polar(cx, cy, rad(p.t), ang(p)); svg += `<circle class="pp-now" cx="${r1(x)}" cy="${r1(yy)}" r="4" fill="${yc(p.y)}" stroke="${INK}"/>` + AX.cap(cx, cy, `${fmt(p.t, 1)} °C`, fs * .9, {anchor: 'middle', fill: INK}); } } }
        const legend = spiral ? [{label: `${fmt(tl, 0)} °C`, color: cCold}, {label: `${fmt(th, 0)} °C`, color: cHot}] : [{label: String(years[0]), color: yc(years[0])}, ...(years.length > 1 ? [{label: String(years.at(-1)), color: cNew}] : [])];
        return {h: 2 * Rr + fs * 3, svg, legend, desc: i18n('{n} années, {d} jours.', {n: String(years.length), d: fmt(P.length, 0)})};
    }
    /** 🎬 du premier au dernier jour (années à virgule) */
    const tempTime = {continu: true, at: TIME_AT, range: spec => { const L = rowsOf(spec, 'rows', 12000).map(r => [ymd(r.date), num(r.temp)]).filter(([d, t]) => d && ok(t)).map(([d]) => d[0] + (doyOf(...d) + 1) / yLen(d[0])); if (L.length < 10) return [];
        const b = L.reduce((x, y) => Math.max(x, y)), ys = [...new Set(L.map(v => Math.ceil(v - 1e-9) - 1))].sort((x, y) => x - y).slice(-30); return [Math.max(ys[0], L.reduce((x, y) => Math.min(x, y))), b]; }};
    const sampleSpiral = () => { const r = rnd('spirale'), rows = []; for (let y = 2021; y <= 2023; y++) for (let i = 0; i < yLen(y); i++) { const [m, d] = fromDoy(y, i), t = 11 + 8.5 * Math.sin((i - 105) / yLen(y) * 2 * Math.PI) + (y - 2021) * .4 + (r() - .5) * 6;
        rows.push({date: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, temp: String(r1(t))}); } return {o: {title: i18n('Les températures, jour après jour (exemple inventé)')}, rows}; };
    async function spiralFrom(spec) {
        const r0 = await meteo('days'), ys = [r0.year - 2, r0.year - 1].filter(y => y >= r0.station.from), all = [r0];
        for (const y of ys) { try { all.unshift(await meteo('days', {year: String(y)})); } catch (_) {} }
        const rows = all.flatMap(r => r.rows.filter(d => d.t !== null).map(d => { const [m, dd] = fromDoy(r.year, d.day); return {date: `${r.year}-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}`, temp: String(d.t)}; }));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les températures à {s}, jour après jour', {s: r0.station.name}), source: stationSrc(r0)}};
    }

    /* ═════════ ☀ Le soleil sur l'année (algorithme de la NOAA) ═════════ */
    /** lever et coucher (minutes TU) ; zen : 90,833° (lever), 96° (aube civile) ; polar : 'day' | 'night' | '' */
    function sunTimes(y, m, d, lat, lon, zen = 90.833) {
        const J0 = jd0(y, m, d), at = minutes => { const jc = (J0 + minutes / 1440 - 2451545) / 36525;
            const L0 = (280.46646 + jc * (36000.76983 + jc * .0003032)) % 360, M = 357.52911 + jc * (35999.05029 - .0001537 * jc), e = .016708634 - jc * (.000042037 + .0000001267 * jc);
            const Cc = Math.sin(M * RAD) * (1.914602 - jc * (.004817 + .000014 * jc)) + Math.sin(2 * M * RAD) * (.019993 - .000101 * jc) + Math.sin(3 * M * RAD) * .000289;
            const om = 125.04 - 1934.136 * jc, lam = L0 + Cc - .00569 - .00478 * Math.sin(om * RAD), eps = 23 + (26 + (21.448 - jc * (46.815 + jc * (.00059 - jc * .001813))) / 60) / 60 + .00256 * Math.cos(om * RAD);
            const dec = Math.asin(Math.sin(eps * RAD) * Math.sin(lam * RAD)), yv = Math.tan(eps * RAD / 2) ** 2;
            const eqt = 4 / RAD * (yv * Math.sin(2 * L0 * RAD) - 2 * e * Math.sin(M * RAD) + 4 * e * yv * Math.sin(M * RAD) * Math.cos(2 * L0 * RAD) - .5 * yv * yv * Math.sin(4 * L0 * RAD) - 1.25 * e * e * Math.sin(2 * M * RAD));
            const ch = Math.cos(zen * RAD) / (Math.cos(lat * RAD) * Math.cos(dec)) - Math.tan(lat * RAD) * Math.tan(dec);
            return {noon: 720 - 4 * lon - eqt, ha: ch > 1 ? NaN : ch < -1 ? Infinity : Math.acos(ch) / RAD}; };
        const n = at(720 - 4 * lon), noon = at(n.noon).noon; if (n.ha === Infinity) return {rise: NaN, set: NaN, noon, len: 1440, polar: 'day'}; if (!ok(n.ha)) return {rise: NaN, set: NaN, noon, len: 0, polar: 'night'};
        let rise = noon - 4 * n.ha, set = noon + 4 * n.ha;
        for (let k = 0; k < 2; k++) { const a = at(rise), b = at(set); if (ok(a.ha)) rise = a.noon - 4 * a.ha; if (ok(b.ha)) set = b.noon + 4 * b.ha; }
        return {rise, set, noon, len: set - rise, polar: ''};
    }
    /** l'écart à TU (heures) : l'heure légale française (window.LCNDA_LUNE si là), l'heure solaire, ou TU */
    function offsetOf(tz, y, m, d, lat, lon) {
        if (tz === 'utc') return 0; if (tz === 'solar') return lon / 15;
        const L = window.LCNDA_LUNE; if (L?.legalOffset) { try { return L.legalOffset(jd0(y, m, d) + .5, lat, lon, '').h; } catch (_) {} }
        const fr = lat > 41 && lat < 51.5 && lon > -5.5 && lon < 10; if (!fr) return lon / 15; if (y < 1976) return 1;
        const last = mm => { const t = new Date(Date.UTC(y, mm, 0)); return t.getUTCDate() - t.getUTCDay(); }, md = m * 100 + d;
        return md >= 300 + last(3) && md < (y < 1996 ? 900 + last(9) : 1000 + last(10)) ? 2 : 1;
    }
    function sunyear(spec, W, fs) {
        const o = spec.o || {}, Y = Math.round(clamp(num(o.year) || new Date().getFullYear(), 1583, 2200)), tz = o.tz || '';
        const PL = rowsOf(spec, 'places', 8).map(r => ({n: str(r.name, 60), lat: num(r.lat), lon: num(r.lon)})).filter(p => ok(p.lat) && ok(p.lon) && Math.abs(p.lat) <= 89 && Math.abs(p.lon) <= 180);
        if (!PL.length) return empty(W, fs, 'Ajoute un lieu : son nom, sa latitude et sa longitude (Paris : 48,857 et 2,352).');
        const N = yLen(Y), p0 = PL[0], cDay = color(o.dayColor, '#ffd43b'), cNight = color(o.nightColor, '#1d2333'), cTw = mix(cDay, cNight, .55);
        const days = Array.from({length: N}, (_, i) => { const [m, d] = fromDoy(Y, i), off = offsetOf(tz, Y, m, d, p0.lat, p0.lon) * 60, s = sunTimes(Y, m, d, p0.lat, p0.lon), c = o.twilight !== false ? sunTimes(Y, m, d, p0.lat, p0.lon, 96) : null;
            return {i, m, d, rise: s.rise + off, set: s.set + off, len: s.len, polar: s.polar, dawn: c ? c.rise + off : NaN, dusk: c ? c.set + off : NaN, cpolar: c?.polar}; });
        const H = clamp(W * .48, 170, 330), G = plot(W, fs, 0, N, 0, 24, {h: H, yFmt: v => `${fmt(v, 0)} h`, noX: true}), x = i => G.x(i), y = mins => G.y(24 - clamp(mins, 0, 1440) / 60);
        let svg = `<rect x="${r1(G.L)}" y="${r1(G.top)}" width="${r1(G.pw)}" height="${r1(G.ph)}" fill="${cNight}"/>`;
        const band = (a, b, fill, cls) => { let up = '', dn = ''; days.forEach(dd => { let A0 = dd[a], B0 = dd[b]; if (dd.polar === 'day' || (cls === 'tw' && dd.cpolar === 'day')) { A0 = 0; B0 = 1440; } else if (!ok(A0) || !ok(B0)) { A0 = B0 = 720; } up += `${up ? 'L' : 'M'}${pt(x(dd.i + .5), y(A0))}`; dn = `L${pt(x(dd.i + .5), y(B0))}` + dn; }); return `<path class="pp-${cls}" d="${up}${dn}Z" fill="${fill}"/>`; };
        if (o.twilight !== false) svg += band('dawn', 'dusk', cTw, 'tw');
        svg += band('rise', 'set', cDay, 'day');
        svg += G.svg.replace(/fill="none" stroke="#c8cdd3"/, 'fill="none" stroke="#1d1d1f"');
        const MS = W < 520 ? MLETTER() : MSHORT(); MS.forEach((m, k) => { const i = doyOf(Y, k + 1, 1); svg += `<line x1="${r1(x(i))}" x2="${r1(x(i))}" y1="${r1(G.top + G.ph)}" y2="${r1(G.top + G.ph + fs * .3)}" stroke="${INK}"/>` + T(x(i + 15), G.top + G.ph + fs * .9, m, {size: fs * .7, fill: MUTED}); });
        const valid = days.filter(dd => !dd.polar), lo = valid.length ? valid.reduce((a, b) => (b.len < a.len ? b : a)) : null, hi = valid.length ? valid.reduce((a, b) => (b.len > a.len ? b : a)) : null;
        [hi, lo].filter(Boolean).forEach((dd, k) => { const yy = y(k ? dd.rise : dd.set) + (k ? -fs * .7 : fs * .7); svg += `<g data-pp-sun="${k ? 'short' : 'long'}" data-len="${hm(dd.len)}" data-rise="${hm(dd.rise)}" data-set="${hm(dd.set)}"><line x1="${r1(x(dd.i + .5))}" x2="${r1(x(dd.i + .5))}" y1="${r1(y(dd.rise))}" y2="${r1(y(dd.set))}" stroke="${INK}" stroke-dasharray="3 2"/>${T(clamp(x(dd.i + .5), G.L + fs * 4, G.L + G.pw - fs * 4), yy, `${dd.d}/${dd.m} : ${hm(dd.len)}`, {size: fs * .72, weight: 700, fill: k ? '#ffffff' : INK})}</g>`; });
        let h = G.bottom;
        if (PL.length > 1 || o.length !== false) { const G2 = plot(W, fs, 0, N, 0, 24, {h: clamp(H * .45, 80, 150), yFmt: v => `${fmt(v, 0)} h`, noX: true}); svg += `<g transform="translate(0 ${r1(h + fs * .6)})">${G2.svg}${T(G2.L + 4, G2.top + fs * .6, i18n('Durée du jour'), {anchor: 'start', size: fs * .75, weight: 700})}`;
            PL.forEach((p, k) => { let d = ''; for (let i = 0; i < N; i++) { const [m, dd] = fromDoy(Y, i), s = sunTimes(Y, m, dd, p.lat, p.lon); d += `${i ? 'L' : 'M'}${pt(G2.x(i + .5), G2.y(s.len / 60))}`; } svg += `<path data-pp-len="${k}" d="${d}" fill="none" stroke="${pick(spec, k, k ? '' : '#d9480f')}" stroke-width="1.8"/>`; });
            svg += '</g>'; h += G2.bottom + fs * .6; }
        const tzW = {utc: i18n('heure TU'), solar: i18n('heure solaire du lieu')}[tz] || i18n('heure légale (France), sinon heure solaire');
        const sum = hi ? i18n('{p}, {y} : le jour le plus long dure {a} ({d1}), le plus court {b} ({d2}) — {tz}.', {p: p0.n || `${fmt(p0.lat, 2)}, ${fmt(p0.lon, 2)}`, y: String(Y), a: hm(hi.len), d1: `${hi.d}/${hi.m}`, b: hm(lo.len), d2: `${lo.d}/${lo.m}`, tz: tzW}) : i18n('Jour ou nuit polaire toute l’année.');
        const AX = ext.animeConstruit, av = AX?.av(o) ?? null; // 🎬 l'année défile (o.avance) : la suite reste voilée, un trait au jour lu
        if (av !== null) { const dd = days[Math.min(N - 1, Math.floor(av * N))], xd = x(av * N), t = `${dd.d} ${MSHORT()[dd.m - 1]} · ${i18n('{h} de jour', {h: hm(dd.len === 1440 ? 1439 : dd.len)})}`; AX.say(t);
            svg += `<rect x="${r1(xd)}" y="${r1(G.top)}" width="${r1(Math.max(0, G.L + G.pw - xd))}" height="${r1(h - G.top)}" fill="#ffffff" fill-opacity=".8"/><line class="pp-now" x1="${r1(xd)}" x2="${r1(xd)}" y1="${r1(G.top)}" y2="${r1(h)}" stroke="#dc2626" stroke-width="2"/>` + T(W / 2, h + fs * 1.4, t, {size: fs * 1.2, weight: 800}); }
        else svg += lines(W / 2, h + fs * .8, wrap(sum, W * .95, fs * .78, 3), fs * .78, {});
        return {h: h + fs * 3.6, svg, legend: [{label: i18n('Jour'), color: cDay}, ...(o.twilight !== false ? [{label: i18n('Aube et crépuscule civils'), color: cTw}] : []), {label: i18n('Nuit'), color: cNight}, ...PL.map((p, k) => ({label: p.n || '—', color: pick(spec, k, k ? '' : '#d9480f')}))], desc: sum};
    }
    const sampleSun = () => ({o: {title: i18n('Le soleil sur l’année'), year: new Date().getFullYear()}, places: [{name: 'Paris', lat: '48.857', lon: '2.352'}, {name: 'Murat', lat: '45.11', lon: '2.87'}, {name: 'Oslo', lat: '59.91', lon: '10.75'}]});
    async function sunFrom(spec) {
        const {D, ev} = await fam(), n = new Map(); ev.forEach(e => { if (D.ll(e[3])) n.set(e[3], (n.get(e[3]) || 0) + 1); });
        const top = [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id]) => { const [lat, lon] = D.ll(id); return {name: D.placeName(id), lat: String(r2(lat * 100) / 100), lon: String(r2(lon * 100) / 100)}; });
        if (!top.length) throw new Error(i18n('Aucun lieu de la famille n’est placé sur la carte (latitude, longitude).'));
        return {...spec, places: top, o: {...(spec.o || {}), title: i18n('Le soleil sur l’année, chez nous')}};
    }

    /* ═════════ 🌕 Calendrier des lunes ═════════ */
    /** l'élongation de la Lune (0 = nouvelle lune, 180 = pleine lune) à l'instant jdUT : window.LCNDA_LUNE si là, sinon les termes principaux */
    function moonElong(j, own = false) {
        const L = window.LCNDA_LUNE; if (!own && L?.moon && L?.sun && L?.jde) { try { const J = L.jde(j); return ((L.moon(J).lon - L.sun(J).lon) % 360 + 360) % 360; } catch (_) {} }
        const D = j - 2451545, s = x => Math.sin(x * RAD), g = 357.529 + .98560028 * D, sl = 280.459 + .98564736 * D + 1.915 * s(g) + .02 * s(2 * g);
        const Mm = 134.963 + 13.064993 * D, De = 297.85 + 12.190749 * D, F = 93.272 + 13.22935 * D;
        const ml = 218.316 + 13.176396 * D + 6.289 * s(Mm) + 1.274 * s(2 * De - Mm) + .658 * s(2 * De) + .214 * s(2 * Mm) - .186 * s(g) - .114 * s(2 * F) + .059 * s(2 * De - 2 * Mm) + .057 * s(2 * De - g - Mm) + .053 * s(2 * De + Mm);
        return ((ml - sl) % 360 + 360) % 360;
    }
    const crossed = (e0, e1, a) => { const w = v => ((v % 360) + 540) % 360 - 180; return w(e0 - a) <= 0 && w(e1 - a) > 0; };
    /** la phase d'un jour (de minuit à minuit, heure du réglage) : {e (à midi), key: new|first|full|last|''} */
    function moonDay(y, m, d, off = 0) { const j = jd0(y, m, d) - off / 24, e0 = moonElong(j), e1 = moonElong(j + 1), e = moonElong(j + .5); let key = ''; for (const [a, k] of [[0, 'new'], [90, 'first'], [180, 'full'], [270, 'last']]) if (crossed(e0, e1, a)) key = k; return {e, key}; }
    /** la Lune dessinée : la partie éclairée selon l'élongation (à droite quand elle croît, vue de l'hémisphère nord) */
    function moonGlyph(cx, cy, r, e, lit, dark) {
        const k = Math.abs(Math.cos(e * RAD)) * r, wax = e < 180, top = pt(cx, cy - r), bot = pt(cx, cy + r);
        const thin = wax ? e < 90 : e > 270, d = wax ? `M${top}A${r1(r)} ${r1(r)} 0 0 1 ${bot}A${r1(k)} ${r1(r)} 0 0 ${thin ? 0 : 1} ${top}Z` : `M${top}A${r1(r)} ${r1(r)} 0 0 0 ${bot}A${r1(k)} ${r1(r)} 0 0 ${thin ? 1 : 0} ${top}Z`;
        return `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="${dark}"/>${(1 - Math.cos(e * RAD)) / 2 > .005 ? `<path d="${d}" fill="${lit}"/>` : ''}`;
    }
    function moongrid(spec, W, fs) {
        const o = spec.o || {}, Y = Math.round(num(o.year)); if (!ok(Y) || Y < 1583 || Y > 2200) return empty(W, fs, 'Ajoute une année (Réglages : de 1583 à 2200).');
        const lit = color(o.litColor, '#f5e6a8'), dark = color(o.darkColor, '#2b3044'), mk = color(o.markColor, '#d9480f'), tzOff = o.tz === 'utc' ? 0 : 1;
        const marks = new Map(); rowsOf(spec, 'marks', 400).forEach(r => { const d = ymd(r.date); if (d && d[0] === Y) { const k = `${d[1]}-${d[2]}`; marks.set(k, [...(marks.get(k) || []), str(r.label, 60) || i18n('Date notée')]); } });
        const lw = fs * 2.4, c = (W - lw) / 31, rr = Math.max(2, c * .4), top = fs * 1.4, MS = MSHORT(); let svg = '', fulls = 0;
        [1, 5, 10, 15, 20, 25, 30].forEach(d => { svg += T(lw + (d - .5) * c, fs * .6, String(d), {size: fs * .62, fill: MUTED}); });
        const AX = ext.animeConstruit, av = AX?.av(o) ?? null, now = av === null ? Infinity : Math.min(yLen(Y) - 1, Math.floor(av * yLen(Y))); let word = ''; // 🎬 l'année défile, nuit après nuit (o.avance)
        for (let m = 1; m <= 12; m++) { const yy = top + (m - .5) * c * 1.15; svg += T(lw - fs * .3, yy, MS[m - 1], {anchor: 'end', size: fs * .68, fill: MUTED});
            const nd = new Date(Date.UTC(Y, m, 0)).getUTCDate();
            for (let d = 1; d <= nd; d++) { const off = o.tz === 'utc' ? 0 : offsetOf('', Y, m, d, 46.5, 2.4), md = moonDay(Y, m, d, off), cx = lw + (d - .5) * c, mm = marks.get(`${m}-${d}`); if (md.key === 'full') fulls++;
                const iD = av === null ? 0 : doyOf(Y, m, d); if (iD === now) { word = `${d} ${MS[m - 1]} ${Y} — ${md.key ? i18n({new: 'nouvelle lune', first: 'premier quartier', full: 'pleine lune', last: 'dernier quartier'}[md.key]) : i18n('{p} % éclairée', {p: String(Math.round((1 - Math.cos(md.e * RAD)) * 50))})}`; svg += `<rect class="pp-now" x="${r1(cx - c / 2 - 1)}" y="${r1(yy - c / 2 - 1)}" width="${r1(c + 2)}" height="${r1(c + 2)}" fill="none" stroke="#dc2626" stroke-width="2.4"/>`; }
                svg += `<g${iD > now ? ' opacity=".13"' : ''} data-pp-moon="${md.key || 'd'}" data-day="${Y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}">${tip(`${d} ${MS[m - 1]} ${Y}${md.key ? ' — ' + i18n({new: 'nouvelle lune', first: 'premier quartier', full: 'pleine lune', last: 'dernier quartier'}[md.key]) : ''}${mm ? ' · ' + mm.join(' ; ') : ''}`)}${moonGlyph(cx, yy, rr, md.e, lit, dark)}`;
                if (md.key === 'full' || md.key === 'new') svg += `<rect x="${r1(cx - c / 2 + .5)}" y="${r1(yy - c / 2 + .5)}" width="${r1(c - 1)}" height="${r1(c - 1)}" fill="none" stroke="${INK}" stroke-width="${md.key === 'full' ? 1.4 : .6}"/>`;
                if (mm) svg += `<rect x="${r1(cx - c / 2 + 1.2)}" y="${r1(yy - c / 2 + 1.2)}" width="${r1(c - 2.4)}" height="${r1(c - 2.4)}" fill="none" stroke="${mk}" stroke-width="2"/>`;
                svg += '</g>'; } }
        const h = top + 12 * c * 1.15 + fs * .4, sum = i18n('{n} pleines lunes en {y} ; heure {tz}.', {n: String(fulls), y: String(Y), tz: tzOff ? i18n('légale (France)') : i18n('TU')}) + (fulls === 13 ? ' ' + i18n('Une « lune bleue » : deux pleines lunes dans un même mois.') : '');
        if (av !== null) { AX.say(word); svg += T(W / 2, h + fs * 1.1, word, {size: fs * 1.1, weight: 800}); } else svg += lines(W / 2, h + fs * .8, wrap(sum, W * .95, fs * .78, 2), fs * .78, {});
        return {h: h + fs * 2.4, svg, legend: [{label: i18n('Pleine lune (cadre épais)'), color: lit}, {label: i18n('Nouvelle lune (cadre fin)'), color: dark}, ...(marks.size ? [{label: i18n('Date notée'), color: mk}] : [])], desc: sum};
    }
    const sampleMoon = () => ({o: {title: i18n('Les lunes de {y}', {y: String(new Date().getFullYear())}), year: new Date().getFullYear()}, marks: [{date: `${new Date().getFullYear()}-06-21`, label: i18n('Mariage de Jean MAZAUD (exemple)')}]});
    async function moonFrom(spec) {
        const {P} = await fam(), by = new Map(); P.forEach(p => { const d = ymd(p.bt); if (d) by.set(d[0], [...(by.get(d[0]) || []), {date: `${d[0]}-${String(d[1]).padStart(2, '0')}-${String(d[2]).padStart(2, '0')}`, label: i18n('Naissance de {n}', {n: [p.f, String(p.l || '').toUpperCase()].filter(Boolean).join(' ')})}]); });
        const best = [...by.entries()].filter(([y]) => y >= 1583 && y <= 2200).sort((a, b) => b[1].length - a[1].length)[0]; if (!best) throw new Error(i18n('Aucune naissance datée au jour près dans ta base.'));
        return {...spec, marks: best[1], o: {...(spec.o || {}), year: best[0], title: i18n('Les lunes de {y} et les naissances de la famille', {y: String(best[0])})}};
    }

    /* ═════════ 🎗 Carte figurative façon Minard ═════════ */
    const HB = () => ext.mapHabillage, KIT = () => ext.diagramLoinDe?.kit, GC = () => ext.diagramCartes;
    const MDEFS = {hbLoupe: false, hbTop: false, hbPhrase: true, hbPoster: false, hbDark: true};
    function minard(spec, W, fs) {
        const o = spec.o || {}, P = rowsOf(spec, 'rows', 400).map((r, i) => ({i, name: str(r.name, 60), lat: num(r.lat), lon: num(r.lon), q: num(r.qty), t: num(r.temp), when: str(r.date, 30), back: r.leg === 'back'})).filter(p => ok(p.lat) && ok(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180 && !(p.lat === 0 && p.lon === 0));
        const route = P.filter(p => ok(p.q) && p.q >= 0);
        if (route.length < 2) return empty(W, fs, 'Ajoute au moins deux étapes du trajet : le lieu, sa latitude, sa longitude et la quantité (personnes, biens…).');
        const kit = KIT(), box0 = [Math.min(...P.map(p => p.lon)), Math.min(...P.map(p => p.lat)), Math.max(...P.map(p => p.lon)), Math.max(...P.map(p => p.lat))];
        let F = null;
        if (kit?.frame) { const box = kit.padBox(box0, .18); F = kit.frame({...spec, o: {...o, map: o.map || (kit.inFrance(box) ? 'fr' : 'monde')}}, W, box); if (F.wait) return F.wait; }
        else { const pad = .18, b = [box0[0] - (box0[2] - box0[0] || 1) * pad, box0[1] - (box0[3] - box0[1] || 1) * pad, box0[2] + (box0[2] - box0[0] || 1) * pad, box0[3] + (box0[3] - box0[1] || 1) * pad], cl = Math.cos((b[1] + b[3]) / 2 * RAD), sx = W / ((b[2] - b[0]) * cl), h = clamp((b[3] - b[1]) * sx, 160, W * 1.1), sy = h / (b[3] - b[1]);
            const pr = {p: (lon, lat) => [(lon - b[0]) * cl * sx, (b[3] - lat) * sy], inv: (x, y) => [b[0] + x / (cl * sx), b[3] - y / sy]}, id = uid();
            F = {pr, w: W, h, uid: id, open: `<g data-geo-map="${id}"><rect width="${r1(W)}" height="${r1(h)}" fill="#f1f0ec"/>`, close: `<rect data-geo-hit="1" width="${r1(W)}" height="${r1(h)}" fill="none" stroke="#c8cdd3" stroke-width=".6"/></g>`, geo: {uid: id, pr, w: W, h}}; }
        const qmax = Math.max(...route.map(p => p.q)) || 1, maxW = clamp(num(o.maxWidth) || W / 16, 4, 90), wOf = q => Math.max(1.2, maxW * q / qmax);
        const cGo = color(o.goColor, '#d9b38c'), cBack = color(o.backColor, '#1d1d1f'), XY = p => F.pr.p(p.lon, p.lat);
        let map = F.open; const legs = [route.filter(p => !p.back), route.filter(p => p.back)];
        legs.forEach((L, li) => { for (let i = 0; i + 1 < L.length; i++) { const a = L[i], b = L[i + 1], [x1, y1] = XY(a), [x2, y2] = XY(b), dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, w1 = wOf(a.q) / 2, w2 = wOf(b.q) / 2;
            if (![x1, y1, x2, y2].every(ok)) continue; const c = li ? cBack : cGo;
            map += `<path data-pp-ribbon="${li}-${i}" d="M${pt(x1 + nx * w1, y1 + ny * w1)}L${pt(x2 + nx * w2, y2 + ny * w2)}L${pt(x2 - nx * w2, y2 - ny * w2)}L${pt(x1 - nx * w1, y1 - ny * w1)}Z" fill="${c}" stroke="${li ? '#000000' : '#8a6a4a'}" stroke-width=".5">${tip(`${a.name} → ${b.name} : ${fmt(a.q, 0)} → ${fmt(b.q, 0)}`)}</path>`;
            if (i) map += `<circle cx="${r1(x1)}" cy="${r1(y1)}" r="${r1(w1)}" fill="${c}"/>`; } });
        const lf = clamp(fs * .78, 8, 13);
        if (o.names !== false) route.forEach(p => { const [x, y] = XY(p); if (ok(x)) map += T(x + 4, y - wOf(p.q) / 2 - lf * .6, `${p.name}${o.qtyLabels !== false ? ' · ' + fmt(p.q, 0) : ''}`, {anchor: 'start', size: lf, weight: 600, extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="3"'}); });
        map += F.close;
        const TP = P.filter(p => ok(p.t)).map(p => ({...p, x: XY(p)[0], y: XY(p)[1]})).filter(p => ok(p.x)).sort((a, b) => a.x - b.x);
        let below = '', bh = 0;
        if (TP.length && o.chart !== false) { const tl = Math.min(...TP.map(p => p.t)), th = Math.max(...TP.map(p => p.t)), tk = ticks(tl, th === tl ? tl + 1 : th, 3), CH = clamp(W * .22, 80, 170), y0 = F.h + fs * 1.2, yv = v => y0 + CH - (v - tk.lo) / ((tk.hi - tk.lo) || 1) * CH, cT = color(o.lineColor, '#2a6fdb'), unit = str(o.unit2, 12);
            tk.ticks.forEach(v => { below += `<line x1="0" x2="${r1(W)}" y1="${r1(yv(v))}" y2="${r1(yv(v))}" stroke="${LINE}" stroke-width=".6"/>` + T(W - 2, yv(v) - fs * .45, `${fmtV(v)}${unit ? ' ' + unit : ''}`, {anchor: 'end', size: fs * .66, fill: MUTED}); });
            TP.forEach(p => { below += `<line data-pp-link="${p.i}" x1="${r1(p.x)}" x2="${r1(p.x)}" y1="${r1(p.y)}" y2="${r1(yv(p.t))}" stroke="${MUTED}" stroke-width=".7" stroke-dasharray="2 3"/>`; });
            below += `<polyline points="${TP.map(p => pt(p.x, yv(p.t))).join(' ')}" fill="none" stroke="${cT}" stroke-width="2"/>` + TP.map(p => `<rect x="${r1(p.x - 2.5)}" y="${r1(yv(p.t) - 2.5)}" width="5" height="5" fill="${cT}"/>` + (W >= 500 || TP.length <= 6 ? T(p.x, yv(p.t) + fs * .9, `${fmtV(p.t)}${p.when ? ' · ' + p.when : ''}`, {size: fs * .62, fill: INK}) : '')).join('');
            below += T(0, F.h + fs * .6, str(o.label2, 60) || i18n('Deuxième mesure'), {anchor: 'start', size: fs * .78, weight: 700}); bh = CH + fs * 2.6; }
        const res = {h: F.h + bh, svg: map + below, geo: F.geo}, hb = HB(); const first = route[0], last = route.at(-1);
        const phrase = i18n('De {a} à {b}, la quantité passe de {q0} à {q1} ({pct} % de ce qui est parti).', {a: first.name || '—', b: last.name || '—', q0: fmt(first.q, 0), q1: fmt(last.q, 0), pct: fmt(first.q ? last.q / first.q * 100 : 0, 0)});
        if (!hb?.decorate) return {...res, legend: [], desc: phrase};
        hb.register?.(F.uid, {pr: F.pr, w: F.w, h: F.h, info: (lon, lat) => { const n = route.map(p => ({p, d: (p.lon - lon) ** 2 + (p.lat - lat) ** 2})).sort((a, b) => a.d - b.d)[0]?.p; return {title: n?.name || '', lines: n ? [`${fmt(n.q, 0)}`] : []}; }});
        const items = route.map(p => { const [x, y] = XY(p); return {x, y, v: p.q, lon: p.lon, lat: p.lat, name: p.name}; }).sort((a, b) => b.v - a.v);
        const out = hb.decorate({spec, fs, res, items, fmtV: v => fmt(v, 0), rankTitle: i18n('Les étapes les plus fournies'), phrase, defs: MDEFS, title: str(o.title, 120) || i18n('Le trajet'), sub: i18n('{n} étapes', {n: String(route.length)}),
            sources: [{label: str(o.source, 160) || i18n('ta généalogie (LCNDA)'), url: ''}, ...(F.base && GC()?.attrOf ? [{label: GC().attrOf(F.base, F.ctx), url: ''}] : [])], near: tg => items.filter(it => it.name !== tg.name).slice(0, 6), valueAt: (lon, lat) => ({v: undefined, name: ''})});
        return {h: out.h, svg: `<g class="pp-minard">${out.svg}</g>`, geo: {...F.geo, mapY: out.mapY}, legend: [{label: i18n('L’aller'), color: cGo}, ...(legs[1].length > 1 ? [{label: i18n('Le retour'), color: cBack}] : [])], desc: phrase};
    }
    const sampleMinard = () => withSaved('minard', {o: {title: i18n('Les MAZAUD montent à Paris (exemple inventé)'), label2: i18n('Âge du plus jeune'), unit2: i18n('ans')},
        rows: [['Murat', 45.11, 2.87, 42, 3, '1852', ''], ['Clermont-Ferrand', 45.78, 3.08, 35, 5, '1855', ''], ['Moulins', 46.57, 3.33, 24, 8, '1861', ''], ['Nevers', 46.99, 3.16, 19, 12, '1866', ''], ['Montargis', 48, 2.73, 14, 15, '1870', ''], ['Paris', 48.857, 2.352, 11, 19, '1874', ''],
            ['Paris', 48.857, 2.352, 4, '', '1890', 'back'], ['Clermont-Ferrand', 45.78, 3.08, 3, '', '1895', 'back'], ['Murat', 45.11, 2.87, 2, '', '1900', 'back']].map(([name, lat, lon, qty, temp, date, leg]) => ({name, lat: String(lat), lon: String(lon), qty: String(qty), temp: String(temp), date, leg}))});
    async function minardFrom(spec) {
        const {D} = await fam(), root = rootOf(D), S = sosaOf(D, root, 10), line = [];
        for (let s = 512; s >= 1; s = s >> 1) { const p = S.get(s); if (!p || D.isLiving(p) || !p.bp || !D.ll(p.bp)) continue; const [lat, lon] = D.ll(p.bp); line.push({name: D.placeName(p.bp), lat: String(lat), lon: String(lon), qty: String((D.kids.get(p.id) || []).length || 1), temp: ok(p.by) && ok(p.dy) ? String(p.dy - p.by) : '', date: ok(p.by) ? String(p.by) : '', leg: ''}); }
        if (line.length < 2) throw new Error(i18n('Il faut au moins deux ancêtres de la lignée paternelle avec un lieu de naissance placé sur la carte.'));
        return {...spec, rows: line, o: {...(spec.o || {}), title: i18n('La lignée paternelle, de lieu en lieu'), label2: i18n('Âge au décès'), unit2: i18n('ans')}};
    }

    /* ═════════ 〰 Fils de vies (storyline) ═════════ */
    function storyline(spec, W, fs) {
        const o = spec.o || {}, by = new Map();
        rowsOf(spec, 'rows', 3000).forEach(r => { const w = str(r.who, 60), a = num(r.from), b0 = num(r.to), pl = str(r.place, 60); if (!w || !ok(a) || !pl) return; const b = ok(b0) && b0 >= a ? b0 : a + 1; if (!by.has(w)) by.set(w, []); by.get(w).push({a, b, pl}); });
        const people = [...by.entries()].slice(0, 40).map(([who, sp]) => ({who, sp: sp.sort((x, y) => x.a - y.a)}));
        if (!people.length) return empty(W, fs, 'Ajoute des périodes : qui, de (année), à (année), et le lieu.');
        const a = Math.min(...people.flatMap(p => p.sp.map(s => s.a))), b = Math.max(...people.flatMap(p => p.sp.map(s => s.b)));
        let st = num(o.step) > 0 ? num(o.step) : [1, 2, 5, 10, 20, 25, 50].find(v => (b - a) / v <= (W < 500 ? 14 : 28)) || 100; while ((b - a) / st > 2000) st *= 10; // une année tapée de travers (« 18500512 ») : un pas plus large
        const steps = []; for (let t = Math.floor(a / st) * st; t <= b; t += st) steps.push(t);
        const placeAt = (p, t) => { let r = null; p.sp.forEach(s => { if (t >= s.a && t < Math.max(s.b, s.a + st)) r = s.pl; }); return r; };
        const nameW = Math.min(W * .28, fs * 8), L = nameW + fs * .5, pw = W - L - fs * .8, x = t => L + (t - steps[0]) / ((steps.at(-1) - steps[0]) || 1) * pw, gap = fs * .9, lh = clamp(fs * .75, 6, 12);
        let prev = new Map(); const pos = []; let H = 0;
        steps.forEach(t => { const groups = new Map(); people.forEach((p, i) => { const pl = placeAt(p, t); if (pl) { if (!groups.has(pl)) groups.set(pl, []); groups.get(pl).push(i); } });
            const G = [...groups.entries()].map(([pl, m]) => ({pl, m: m.sort((u, v) => (prev.get(u) ?? 1e9 + u) - (prev.get(v) ?? 1e9 + v)), k: m.some(i => prev.has(i)) ? m.filter(i => prev.has(i)).reduce((s, i) => s + prev.get(i), 0) / m.filter(i => prev.has(i)).length : 1e9 + m[0]}));
            G.sort((u, v) => u.k - v.k || v.m.length - u.m.length); let y = 0; const now = new Map(), gs = [];
            G.forEach(g => { gs.push({pl: g.pl, y0: y, n: g.m.length}); g.m.forEach(i => { now.set(i, y + lh / 2); y += lh; }); y += gap; });
            pos.push({t, now, gs}); H = Math.max(H, y); prev = new Map([...now.entries()].map(([i, yy]) => [i, yy])); });
        const top = fs * .4, sw = (steps.length > 1 ? pw / (steps.length - 1) : pw) * .5, pc = pl => mix(pick(spec, hashN(pl), ''), '#ffffff', .78);
        let svg = '', lastPl = new Map();
        pos.forEach((P, k) => P.gs.forEach(g => { const key = g.pl, same = lastPl.get(key) === k - 1; lastPl.set(key, k); if (g.n < 2 && o.solo !== true) return;
            svg += `<rect data-pp-meet="${esc(key)}" x="${r1(x(P.t) - sw / 2)}" y="${r1(top + g.y0 - 2)}" width="${r1(sw)}" height="${r1(g.n * lh + 4)}" fill="${pc(key)}"/>`;
            if (!same) svg += T(x(P.t) - sw / 2 + 2, top + g.y0 - fs * .45, cut(key, Math.max(fs * 3, sw * 3), fs * .66), {anchor: 'start', size: fs * .66, fill: MUTED, weight: 700}); }));
        people.forEach((p, i) => { const c = pick(spec, i, ''); let d = '', last = null, first = null;
            pos.forEach(P => { const yy = P.now.get(i); if (yy === undefined) { last = null; return; } const X = x(P.t), Y = top + yy; if (!first) first = [X, Y];
                d += last ? `C${pt((last[0] + X) / 2, last[1])} ${pt((last[0] + X) / 2, Y)} ${pt(X, Y)}` : `M${pt(X, Y)}`; last = [X, Y]; });
            if (!first) return; svg += `<g data-pp-life="${i}">${tip(p.who)}<path d="${d}" fill="none" stroke="${c}" stroke-width="${r1(clamp(lh * .45, 1.5, 4))}" stroke-linecap="square"/>${T(first[0] - 4, first[1], cut(p.who, Math.max(fs * 3, first[0] - 6), fs * .72), {anchor: 'end', size: fs * .72, fill: c, weight: 700})}</g>`; });
        const tk = ticks(steps[0], steps.at(-1), W < 500 ? 4 : 8), yb = top + H + fs * .3; svg += `<line x1="${r1(L)}" x2="${r1(L + pw)}" y1="${r1(yb)}" y2="${r1(yb)}" stroke="${INK}"/>`;
        tk.ticks.filter(v => v >= steps[0] && v <= steps.at(-1)).forEach(v => { svg += `<line x1="${r1(x(v))}" x2="${r1(x(v))}" y1="${r1(yb)}" y2="${r1(yb + fs * .3)}" stroke="${INK}"/>` + T(x(v), yb + fs * .95, yw(v), {size: fs * .72, fill: MUTED}); });
        return {h: yb + fs * 1.8, svg, legend: [], desc: i18n('{n} vies, de {a} à {b}.', {n: String(people.length), a: yw(a), b: yw(b)})};
    }
    const sampleStory = () => ({o: {title: i18n('Fils de vies (exemple inventé)')}, rows: [['Jean MAZAUD', 1820, 1845, 'Murat'], ['Jean MAZAUD', 1845, 1880, 'Aurillac'], ['Marie LACOMBE', 1825, 1848, 'Salers'], ['Marie LACOMBE', 1848, 1885, 'Aurillac'],
        ['Pierre MAZAUD', 1850, 1872, 'Aurillac'], ['Pierre MAZAUD', 1872, 1910, 'Paris'], ['Anne DURAND', 1852, 1875, 'Lyon'], ['Anne DURAND', 1875, 1912, 'Paris'], ['Louis VALOMBRE', 1830, 1860, 'Murat'], ['Louis VALOMBRE', 1860, 1890, 'Lyon'], ['Jeanne VALOMBRE', 1858, 1880, 'Lyon'], ['Jeanne VALOMBRE', 1880, 1920, 'Paris']].map(([who, from, to, place]) => ({who, from: String(from), to: String(to), place}))});
    async function storyFrom(spec) {
        const {D, ev} = await fam(), root = rootOf(D), S = sosaOf(D, root, 4), rows = [];
        S.forEach(p => { if (D.isLiving(p)) return; const E = ev.filter(e => e[0] === p.id && D.placeName(e[3])).sort((x, y) => x[1] - y[1]); E.forEach((e, k) => { const nx = E[k + 1], to = nx ? nx[1] : ok(p.dy) ? p.dy : e[1] + 1; if (nx && nx[3] === e[3]) return; rows.push({who: D.nameOf(p), from: String(e[1]), to: String(Math.max(to, e[1] + 1)), place: D.placeName(e[3])}); }); });
        if (rows.length < 2) throw new Error(i18n('Pas assez de lieux datés pour les ancêtres de la personne de départ.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les fils de vies de mes ancêtres')}};
    }

    /* ═════════ 💬 Courbe annotée ═════════ */
    function annotline(spec, W, fs) {
        const o = spec.o || {}, S = new Map(); rowsOf(spec).forEach(r => { const x = num(r.x) || yearOf0(r.x), y = num(r.value); if (!ok(x) || !ok(y)) return; const s = str(r.series, 40); if (!S.has(s)) S.set(s, []); S.get(s).push([x, y]); });
        const ser = [...S.entries()].slice(0, 8).map(([n, p]) => ({n, p: p.sort((a, b) => a[0] - b[0])})).filter(s => s.p.length);
        if (!ser.length || ser.every(s => s.p.length < 2)) return empty(W, fs, 'Ajoute des points : x (une année) et une valeur ; puis des bulles dans « Les bulles ».');
        const all = ser.flatMap(s => s.p), xa = Math.min(...all.map(p => p[0])), xb = Math.max(...all.map(p => p[0])), xf = axFmt(all.map(p => p[0])), poster = !!o.poster, k = poster ? 1.15 : 1;
        const dark = poster && o.dark !== false, ink = dark ? '#eeeeee' : INK, bg = dark ? '#111418' : '#ffffff';
        const notes = rowsOf(spec, 'notes', 30).map(r => ({x: num(r.x) || yearOf0(r.x), t: str(r.text, 160), side: r.side})).filter(n => ok(n.x) && n.t);
        const G = plot(W, fs * k, xa, xb, Math.min(...all.map(p => p[1])), Math.max(...all.map(p => p[1])), {h: clamp(W * .42, 160, 320)}), c0 = color(o.lineColor, '#2a6fdb'), cN = color(o.noteColor, '#d9480f');
        let svg = '', plotSvg = G.svg;
        if (dark) plotSvg = plotSvg.replace(/fill="#5f6670"/g, 'fill="#aab0c0"').replace(/stroke="#1d1d1f"/g, 'stroke="#eeeeee"').replace(/stroke="#c8cdd3"/g, 'stroke="#3a3f4a"');
        svg += plotSvg; ser.forEach((s, i) => { const c = i ? pick(spec, i, '') : c0; svg += `<polyline points="${s.p.map(p => pt(G.x(p[0]), G.y(p[1]))).join(' ')}" fill="none" stroke="${c}" stroke-width="${poster ? 3 : 2.2}"/>`;
            if (o.points !== false) s.p.forEach((p, j) => { svg += `<rect data-pp-pt="${i}-${j}" data-x="${p[0]}" x="${r1(G.x(p[0]) - 3)}" y="${r1(G.y(p[1]) - 3)}" width="6" height="6" fill="${bg}" stroke="${c}" stroke-width="1.4">${tip(`${xf(p[0])} : ${fmtV(p[1])}`)}</rect>`; }); });
        const near = x => { let best = null; ser[0].p.forEach(p => { if (!best || Math.abs(p[0] - x) < Math.abs(best[0] - x)) best = p; }); return best; };
        const boxW = clamp(W * .3, fs * 8, fs * 14), placed = []; let callouts = '';
        notes.sort((u, v) => u.x - v.x).forEach((n, i) => { const p = near(n.x); if (!p) return; const px = G.x(p[0]), py = G.y(p[1]), L0 = wrap(n.t, boxW - fs * .8, fs * .78 * k, 3), bh = L0.length * fs * .95 * k + fs * .6;
            const up = n.side === 'down' ? false : n.side === 'up' ? true : py > G.top + G.ph * .45; let bx = clamp(px - boxW / 2, 0, W - boxW - 6), by = up ? G.top + fs * .3 : G.top + G.ph - bh - fs * .3;
            for (let g = 0; g < 6 && placed.some(q => !(bx + boxW < q[0] || bx > q[0] + q[2] || by + bh < q[1] || by > q[1] + q[3])); g++) by += up ? bh + fs * .4 : -(bh + fs * .4);
            placed.push([bx, by, boxW, bh]); const ax = clamp(px, bx, bx + boxW), ay = up ? by + bh : by;
            callouts += `<g data-pp-note="${i}"><line x1="${r1(px)}" y1="${r1(py)}" x2="${r1(ax)}" y2="${r1(ay)}" stroke="${cN}" stroke-width="1.4"/><circle cx="${r1(px)}" cy="${r1(py)}" r="4.5" fill="${cN}"/>`
                + `<rect x="${r1(bx + 3)}" y="${r1(by + 3)}" width="${r1(boxW)}" height="${r1(bh)}" fill="#2b59c3"/><rect x="${r1(bx)}" y="${r1(by)}" width="${r1(boxW)}" height="${r1(bh)}" fill="${bg}" stroke="${ink}" stroke-width="1.5"/>`
                + L0.map((l, j) => T(bx + fs * .4, by + fs * .3 + (j + .5) * fs * .95 * k + fs * .05, l, {anchor: 'start', size: fs * .78 * k, fill: ink, weight: j ? 400 : 700})).join('') + '</g>'; });
        const minY = Math.min(0, ...placed.map(q => q[1])), maxY = Math.max(G.bottom, ...placed.map(q => q[1] + q[3] + 4)); svg += callouts;
        let h = maxY - minY, out = `<g transform="translate(0 ${r1(-minY)})">${svg}</g>`;
        if (str(o.source, 160)) { out += T(0, h + fs * .7, `${i18n('Source :')} ${str(o.source, 160)}`, {anchor: 'start', size: fs * .7, fill: dark ? '#aab0c0' : MUTED}); h += fs * 1.4; }
        if (poster) out = `<rect x="-8" y="-8" width="${r1(W + 16)}" height="${r1(h + 16)}" fill="${bg}"/>${out}`;
        return {h: h + fs * .4, svg: `<g class="pp-annot" data-pp-poster="${poster ? 1 : 0}">${out}</g>`, legend: ser.length > 1 ? ser.map((s, i) => ({label: s.n || '—', color: i ? pick(spec, i, '') : c0})) : [], desc: i18n('{n} bulles.', {n: String(notes.length)})};
    }
    const yearOf0 = v => { const y = L17.H.yearOf(v); return y === null ? NaN : y; };
    const sampleAnnot = () => { const r = rnd('annot'), rows = []; for (let y = 1700; y <= 1900; y += 5) { let v = 38 + (y - 1700) * .05 + (r() - .5) * 6; if (y === 1710) v -= 18; if (y === 1795) v -= 9; if (y === 1855) v += 12; rows.push({x: String(y), value: String(r1(v)), series: ''}); }
        return withSaved('annotline', {o: {title: i18n('Les baptêmes à Murat (exemple inventé)'), source: i18n('exemple inventé')}, rows, notes: [{x: '1710', text: i18n('Le grand hiver de 1709 : les baptêmes s’effondrent.'), side: ''}, {x: '1795', text: i18n('La Révolution : registres tenus autrement.'), side: ''}, {x: '1855', text: i18n('Les MAZAUD reviennent au pays.'), side: ''}]}); };
    async function annotFrom(spec) {
        const {P} = await fam(), m = new Map(); P.forEach(p => { if (ok(p.by)) { const d = Math.floor(p.by / 10) * 10; m.set(d, (m.get(d) || 0) + 1); } });
        if (m.size < 2) throw new Error(i18n('Pas assez de naissances datées dans ta base.'));
        const rows = [...m.entries()].sort((a, b) => a[0] - b[0]).map(([x, v]) => ({x: String(x), value: String(v), series: ''})); return {...spec, rows, notes: spec.notes || [], o: {...(spec.o || {}), title: i18n('Les naissances de ma base, décennie par décennie')}};
    }

    /* ═════════ 🐝 Réseau en ruche ═════════ */
    function hiveplot(spec, W, fs) {
        const o = spec.o || {}, N = new Map(); rowsOf(spec, 'nodes', 600).forEach(r => { const n = str(r.name, 60); if (n && !N.has(n)) N.set(n, {n, c: str(r.axis, 40) || i18n('Autres'), v: num(r.value)}); });
        if (N.size < 2) return empty(W, fs, 'Ajoute des points : un nom, une catégorie (l’axe) et une valeur ; puis les liens entre eux.');
        const nA = String(o.axes) === '3' ? 3 : 4, cnt = new Map(); N.forEach(x => cnt.set(x.c, (cnt.get(x.c) || 0) + 1));
        let cats = [...cnt.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0]); if (cats.length > nA) { const keep = new Set(cats.slice(0, nA - 1)); N.forEach(x => { if (!keep.has(x.c)) x.c = i18n('Autres'); }); cats = [...cats.slice(0, nA - 1), i18n('Autres')]; }
        const Rr = Math.min(W / 2 - fs * 2.5, 260), cx = W / 2, cy = Rr + fs * 2, r0 = Rr * .14, ang = k => -90 + k * 360 / cats.length, pos = new Map();
        cats.forEach((c, k) => { const L = [...N.values()].filter(x => x.c === c).sort((a, b) => (ok(a.v) ? a.v : -1e99) - (ok(b.v) ? b.v : -1e99)), vs = L.map(x => x.v).filter(ok), lo = Math.min(...vs), hi = Math.max(...vs);
            L.forEach((x, i) => { const t = o.pos === 'value' && vs.length && hi > lo && ok(x.v) ? (x.v - lo) / (hi - lo) : L.length > 1 ? i / (L.length - 1) : .5; pos.set(x.n, {k, r: r0 + t * (Rr - r0), c}); }); });
        let svg = ''; cats.forEach((c, k) => { const [x1, y1] = polar(cx, cy, r0, ang(k)), [x2, y2] = polar(cx, cy, Rr, ang(k)), [lx, ly] = polar(cx, cy, Rr + fs * 1.1, ang(k)); svg += `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke="${INK}" stroke-width="2"/>` + T(lx, ly, cut(c, W * .3, fs * .8), {size: fs * .8, weight: 700, fill: pick(spec, k, '')}); });
        const E = rowsOf(spec, 'edges', 3000).map(r => ({a: pos.get(str(r.from, 60)), b: pos.get(str(r.to, 60)), w: num(r.weight)})).filter(e => e.a && e.b), wmax = Math.max(1, ...E.map(e => (ok(e.w) ? e.w : 1)));
        E.forEach((e, i) => { const aA = ang(e.a.k), aB = ang(e.b.k), [x1, y1] = polar(cx, cy, e.a.r, aA), [x2, y2] = polar(cx, cy, e.b.r, aB); let d;
            if (e.a.k === e.b.k) { const [qx, qy] = polar(cx, cy, (e.a.r + e.b.r) / 2, aA + 22); d = `M${pt(x1, y1)}Q${pt(qx, qy)} ${pt(x2, y2)}`; }
            else { let dl = ((aB - aA) % 360 + 540) % 360 - 180; const [c1x, c1y] = polar(cx, cy, e.a.r, aA + dl / 3), [c2x, c2y] = polar(cx, cy, e.b.r, aB - dl / 3); d = `M${pt(x1, y1)}C${pt(c1x, c1y)} ${pt(c2x, c2y)} ${pt(x2, y2)}`; }
            svg += `<path data-pp-edge="${i}" d="${d}" fill="none" stroke="${pick(spec, e.a.k, '')}" stroke-opacity=".5" stroke-width="${r2(.8 + 2.6 * (ok(e.w) ? e.w : 1) / wmax)}"/>`; });
        const labels = o.labels !== false; pos.forEach((p, n) => { const [x, y] = polar(cx, cy, p.r, ang(p.k)); svg += `<g data-pp-node="${esc(n)}">${tip(`${n} — ${p.c}${ok(N.get(n).v) ? ' · ' + fmtV(N.get(n).v) : ''}`)}<rect x="${r1(x - 3.5)}" y="${r1(y - 3.5)}" width="7" height="7" fill="${pick(spec, p.k, '')}" stroke="${INK}"/></g>`;
            if (labels && N.size <= (W < 500 ? 24 : 60)) svg += T(x + 6, y - 5, cut(n, fs * 7, fs * .62), {anchor: 'start', size: fs * .62, fill: INK, extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="2.5"'}); });
        return {h: 2 * Rr + fs * 4, svg, legend: [], desc: i18n('{n} points, {e} liens, {a} axes.', {n: String(N.size), e: String(E.length), a: String(cats.length)})};
    }
    const sampleHive = () => { const P = [['Jean MAZAUD', 'Cultivateurs', 7], ['Pierre MAZAUD', 'Cultivateurs', 5], ['Louis MAZAUD', 'Artisans', 4], ['Marie LACOMBE', 'Cultivateurs', 6], ['Anne LACOMBE', 'Marchands', 2], ['Paul DURAND', 'Artisans', 3], ['Jeanne DURAND', 'Marchands', 5], ['Louise VALOMBRE', 'Notables', 1], ['Antoine VALOMBRE', 'Notables', 3], ['Marie DURAND', 'Artisans', 8], ['Jean LACOMBE', 'Marchands', 4]];
        const E = [[0, 3], [1, 4], [2, 5], [6, 7], [8, 9], [0, 1], [1, 2], [3, 10], [5, 6], [7, 8], [4, 9], [2, 10]];
        return {o: {title: i18n('Les mariages entre métiers (exemple inventé)')}, nodes: P.map(([name, axis, v]) => ({name, axis: i18n(axis), value: String(v)})), edges: E.map(([a, b]) => ({from: P[a][0], to: P[b][0], weight: '1'}))}; };
    async function hiveFrom(spec) {
        const {D, P} = await fam(), S = sosaOf(D, rootOf(D), 6), ids = new Set([...S.values()].filter(p => !D.isLiving(p)).map(p => p.id)); if (ids.size < 3) throw new Error(i18n('Il faut au moins les parents de la personne de départ.'));
        const cen = p => (ok(p.by) ? i18n('{n}e siècle', {n: String(Math.floor((p.by - 1) / 100) + 1)}) : i18n('Sans date')), nodes = [], edges = [];
        P.filter(p => ids.has(p.id)).forEach(p => nodes.push({name: D.nameOf(p), axis: cen(p), value: String((D.kids.get(p.id) || []).length)}));
        P.filter(p => ids.has(p.id)).forEach(p => [p.fa, p.mo].forEach(q => { if (q && ids.has(q)) edges.push({from: D.nameOf(D.byId.get(q)), to: D.nameOf(p), weight: '1'}); }));
        return {...spec, nodes, edges, o: {...(spec.o || {}), title: i18n('Mes ancêtres par siècle (valeur : enfants connus)')}};
    }

    /* ═════════ 🕸 Liens en faisceaux ═════════ */
    function edgebundle(spec, W, fs) {
        const o = spec.o || {}, leaves = new Map(); rowsOf(spec, 'nodes', 400).forEach(r => { const n = str(r.name, 60); if (n && !leaves.has(n)) leaves.set(n, (str(r.group, 120) || i18n('Autres')).split('/').map(s => s.trim()).filter(Boolean).slice(0, 4)); });
        if (leaves.size < 3) return empty(W, fs, 'Ajoute des points (un nom, un groupe : « Côté père/MAZAUD ») et les liens entre eux.');
        const root = {id: '', kids: new Map(), d: 0}; const nodeOf = new Map();
        leaves.forEach((path, n) => { let cur = root; path.forEach(seg => { if (!cur.kids.has(seg)) cur.kids.set(seg, {id: cur.id + '/' + seg, name: seg, kids: new Map(), d: cur.d + 1, up: cur}); cur = cur.kids.get(seg); }); const lf = {id: '#' + n, name: n, kids: new Map(), d: cur.d + 1, up: cur, leaf: true}; cur.kids.set('#' + n, lf); nodeOf.set(n, lf); });
        const order = [], walk = (nd, top) => { if (nd.leaf) { order.push({nd, top}); return; } [...nd.kids.values()].forEach(k => walk(k, nd === root ? k.name : top)); }; walk(root, '');
        const tops = [...root.kids.keys()], slots = order.length + tops.length, Dm = Math.max(...order.map(x => x.nd.d)), lw = W < 500 ? fs * 4.5 : fs * 7, Rr = Math.max(fs * 4, Math.min(W / 2 - lw, 300)), cx = W / 2, cy = Rr + lw;
        let s = 0, prevTop = null; order.forEach(x => { if (x.top !== prevTop) { if (prevTop !== null) s++; prevTop = x.top; } x.nd.a = (s + .5) / slots * 360 - 90; x.nd.r = Rr; s++; });
        const place = nd => { if (nd.leaf) return [nd.a]; const as = [...nd.kids.values()].flatMap(place); nd.a = as.reduce((u, v) => u + v, 0) / as.length; nd.r = nd === root ? 0 : Rr * nd.d / Dm; return as; }; place(root); root.r = 0;
        const xy = nd => polar(cx, cy, nd.r, nd.a), beta = clamp(num(o.beta ?? 85), 0, 100) / 100, tIdx = new Map(tops.map((t, i) => [t, i]));
        let svg = ''; const E = rowsOf(spec, 'edges', 3000).map(r => [nodeOf.get(str(r.from, 60)), nodeOf.get(str(r.to, 60))]).filter(([a, b]) => a && b && a !== b);
        E.forEach(([a, b], i) => { const up = []; let u = a; while (u) { up.push(u); u = u.up; } const anc = new Set(up); const dn = []; let v = b; while (v && !anc.has(v)) { dn.push(v); v = v.up; }
            const path = [...up.slice(0, up.indexOf(v) + 1), ...dn.reverse()].map(xy), n = path.length - 1, P0 = path[0], Pn = path[n];
            const pts = path.map((p, k) => [beta * p[0] + (1 - beta) * (P0[0] + k / n * (Pn[0] - P0[0])), beta * p[1] + (1 - beta) * (P0[1] + k / n * (Pn[1] - P0[1]))]);
            const top = order.find(x => x.nd === a)?.top; svg += `<path data-pp-bundle="${i}" d="${basis(pts)}" fill="none" stroke="${pick(spec, tIdx.get(top) || 0, '')}" stroke-opacity=".55" stroke-width="1.3"/>`; });
        const deg = new Map(); E.forEach(([a, b]) => { deg.set(a, (deg.get(a) || 0) + 1); deg.set(b, (deg.get(b) || 0) + 1); });
        order.forEach(({nd, top}) => { const [x, y] = polar(cx, cy, Rr + 3, nd.a), [lx, ly] = polar(cx, cy, Rr + 9, nd.a), flip = nd.a > 90 && nd.a < 270, c = pick(spec, tIdx.get(top) || 0, '');
            svg += `<g data-pp-leaf="${esc(nd.name)}">${tip(`${nd.name} — ${deg.get(nd) || 0}`)}<rect x="${r1(x - 2.5)}" y="${r1(y - 2.5)}" width="5" height="5" fill="${c}"/>${T(lx, ly, cut(nd.name, lw - fs * .9, fs * .66), {anchor: flip ? 'end' : 'start', size: fs * .66, fill: INK, rotate: flip ? nd.a - 180 : nd.a})}</g>`; });
        return {h: 2 * cy, svg, legend: tops.map((t, i) => ({label: t, color: pick(spec, i, '')})), desc: i18n('{n} points, {e} liens.', {n: String(order.length), e: String(E.length)})};
    }
    const sampleBundle = () => { const F = {'Côté père/MAZAUD': ['Jean', 'Pierre', 'Louis', 'Antoine'], 'Côté père/DURAND': ['Paul', 'Marie', 'Jeanne'], 'Côté mère/LACOMBE': ['Anne', 'Joseph', 'Marie'], 'Côté mère/VALOMBRE': ['Louise', 'François', 'Jean']};
        const nodes = []; Object.entries(F).forEach(([g, L]) => L.forEach(f => nodes.push({name: `${f} ${g.split('/')[1]}`, group: g.split('/').map(i18n).join('/')})));
        const E = [[0, 4], [1, 7], [2, 10], [3, 12], [5, 8], [6, 11], [9, 12], [0, 1], [4, 5], [7, 8], [10, 11], [2, 6], [1, 9], [3, 8]]; return {o: {title: i18n('Les familles alliées (exemple inventé)')}, nodes, edges: E.map(([a, b]) => ({from: nodes[a].name, to: nodes[b].name}))}; };
    async function bundleFrom(spec) {
        const {D} = await fam(), S = sosaOf(D, rootOf(D), 7), side = new Map(); S.forEach((p, s) => { if (s >= 2 && !D.isLiving(p)) side.set(p.id, (Math.floor(s / 2 ** Math.floor(Math.log2(s) - 1)) === 2 ? i18n('Côté père') : i18n('Côté mère')) + '/' + (String(p.l || '').toUpperCase() || i18n('Sans nom'))); });
        if (side.size < 3) throw new Error(i18n('Il faut au moins les parents de la personne de départ.'));
        const nodes = [...side.entries()].map(([id, g]) => ({name: D.nameOf(D.byId.get(id)), group: g})), edges = [];
        D.couples.forEach(([a, b]) => { if (side.has(a) && side.has(b)) edges.push({from: D.nameOf(D.byId.get(a)), to: D.nameOf(D.byId.get(b))}); });
        side.forEach((g, id) => { const p = D.byId.get(id); [p.fa, p.mo].forEach(q => { if (side.has(q)) edges.push({from: D.nameOf(D.byId.get(q)), to: D.nameOf(p)}); }); });
        return {...spec, nodes, edges, o: {...(spec.o || {}), title: i18n('Mes ancêtres : mariages et filiations entre les familles')}};
    }

    /* ═════════ ◐ Euler à la bonne taille ═════════ */
    const lens = (r1_, r2_, d) => { if (d >= r1_ + r2_) return 0; if (d <= Math.abs(r1_ - r2_)) return Math.PI * Math.min(r1_, r2_) ** 2;
        return r1_ * r1_ * Math.acos((d * d + r1_ * r1_ - r2_ * r2_) / (2 * d * r1_)) + r2_ * r2_ * Math.acos((d * d + r2_ * r2_ - r1_ * r1_) / (2 * d * r2_)) - .5 * Math.sqrt((-d + r1_ + r2_) * (d + r1_ - r2_) * (d - r1_ + r2_) * (d + r1_ + r2_)); };
    /** la distance des centres pour que deux cercles (rayons ra, rb) se recouvrent sur l'aire voulue (exact, par dichotomie) */
    const distFor = (ra, rb, ov) => { if (ov <= 0) return ra + rb + 1e-9; if (ov >= Math.PI * Math.min(ra, rb) ** 2) return Math.abs(ra - rb); let lo = Math.abs(ra - rb), hi = ra + rb; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (lens(ra, rb, m) > ov) lo = m; else hi = m; } return (lo + hi) / 2; };
    /** les aires de chaque région (par un quadrillage fin) : {combinaison triée → aire} */
    function regionAreas(C3, n = 220) {
        const x0 = Math.min(...C3.map(c => c.x - c.r)), x1 = Math.max(...C3.map(c => c.x + c.r)), y0 = Math.min(...C3.map(c => c.y - c.r)), y1 = Math.max(...C3.map(c => c.y + c.r)), dx = (x1 - x0) / n, dy = (y1 - y0) / n, out = {};
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = x0 + (i + .5) * dx, y = y0 + (j + .5) * dy, k = C3.map((c, q) => ((x - c.x) ** 2 + (y - c.y) ** 2 <= c.r * c.r ? q : -1)).filter(q => q >= 0).join('&'); if (k) out[k] = (out[k] || 0) + dx * dy; }
        return out;
    }
    /** les cercles : sets = [{name, size}], ov = {'0&1': aire de l'intersection} ; 3 ensembles : la meilleure position trouvée, avec l'erreur */
    function eulerLayout(sets, ov, excl) {
        const C3 = sets.map(s => ({r: Math.sqrt(s.size / Math.PI), x: 0, y: 0}));
        if (C3.length === 1) return {C3, err: 0};
        const d01 = distFor(C3[0].r, C3[1].r, ov['0&1'] || 0); C3[1].x = d01;
        if (C3.length === 2) return {C3, err: 0};
        const d02 = distFor(C3[0].r, C3[2].r, ov['0&2'] || 0), d12 = distFor(C3[1].r, C3[2].r, ov['1&2'] || 0), cx = (d02 * d02 - d12 * d12 + d01 * d01) / (2 * d01 || 1);
        C3[2].x = cx; C3[2].y = Math.sqrt(Math.max(0, d02 * d02 - cx * cx));
        const tot = Object.values(excl).reduce((s, v) => s + v, 0) || 1, errOf = () => { const A = regionAreas(C3, 90); return Object.keys({...excl, ...A}).reduce((s, k) => s + Math.abs((A[k] || 0) - (excl[k] || 0)), 0) / (2 * tot); };
        let err = errOf(), step = Math.max(C3[0].r, C3[1].r, C3[2].r) * .25;
        for (let it = 0; it < 60 && step > 1e-3; it++) { let better = false; for (const [q, ax] of [[2, 'x'], [2, 'y'], [1, 'x']]) for (const sg of [1, -1]) { C3[q][ax] += sg * step; const e = errOf(); if (e < err - 1e-6) { err = e; better = true; } else C3[q][ax] -= sg * step; } if (!better) step /= 2; }
        const A = regionAreas(C3, 220); err = Object.keys({...excl, ...A}).reduce((s, k) => s + Math.abs((A[k] || 0) - (excl[k] || 0)), 0) / (2 * tot);
        return {C3, err};
    }
    function eulerprop(spec, W, fs) {
        const o = spec.o || {}, combos = new Map();
        rowsOf(spec).forEach(r => { const s = [...new Set(String(r.sets ?? '').split(/\s*[+&∩,;]\s*/).map(x => str(x, 40)).filter(Boolean))].sort(), v = num(r.value); if (!s.length || !ok(v) || v < 0) return; const k = s.join('&'); combos.set(k, (combos.get(k) || 0) + v); });
        const size = new Map(); combos.forEach((v, k) => k.split('&').forEach(n => size.set(n, (size.get(n) || 0) + v)));
        const names = [...size.entries()].filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
        if (names.length < 2) return empty(W, fs, 'Ajoute au moins deux ensembles : la combinaison (A, B, A+B…) et combien n’appartiennent qu’à elle.');
        const idx = new Map(names.map((n, i) => [n, i])), sets = names.map(n => ({name: n, size: size.get(n)})), ov = {}, excl = {};
        combos.forEach((v, k) => { const q = k.split('&').filter(n => idx.has(n)).map(n => idx.get(n)).sort(); if (!q.length) return; excl[q.join('&')] = (excl[q.join('&')] || 0) + v; for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) ov[`${q[i]}&${q[j]}`] = (ov[`${q[i]}&${q[j]}`] || 0) + v; });
        sets.forEach((s, i) => { s.size = Object.entries(excl).filter(([k]) => k.split('&').includes(String(i))).reduce((a, [, v]) => a + v, 0); });
        const {C3, err} = eulerLayout(sets, ov, excl), x0 = Math.min(...C3.map(c => c.x - c.r)), x1 = Math.max(...C3.map(c => c.x + c.r)), y0 = Math.min(...C3.map(c => c.y - c.r)), y1 = Math.max(...C3.map(c => c.y + c.r));
        const box = Math.min(W * .9, 520), sc = box / Math.max(x1 - x0, y1 - y0), ox = (W - (x1 - x0) * sc) / 2, oy = fs * .6, X = c => ox + (c.x - x0) * sc, Y = c => oy + (c.y - y0) * sc;
        let svg = ''; C3.forEach((c, i) => { const col = pick(spec, i, i === 0 ? color(o.color1, '') : i === 1 ? color(o.color2, '') : color(o.color3, '')); svg += `<circle data-pp-set="${i}" data-area="${r2(c.r * c.r * Math.PI)}" data-r="${r2(c.r)}" data-cx="${r2(c.x)}" data-cy="${r2(c.y)}" cx="${r1(X(c))}" cy="${r1(Y(c))}" r="${r1(c.r * sc)}" fill="${col}" fill-opacity=".35" stroke="${col}" stroke-width="2.2">${tip(`${names[i]} : ${fmtV(sets[i].size)}`)}</circle>`; });
        C3.forEach((c, i) => { const others = C3.filter((_, j) => j !== i), cx0 = C3.reduce((s, q) => s + q.x, 0) / C3.length, cy0 = C3.reduce((s, q) => s + q.y, 0) / C3.length, dx = c.x - cx0, dy = c.y - cy0, dl = Math.hypot(dx, dy) || 1;
            const lx = X(c) + dx / dl * c.r * sc * .55, ly = Y(c) + dy / dl * c.r * sc * .55 + (others.length ? 0 : 0); svg += T(lx, ly, cut(names[i], W * .3, fs * .85), {size: fs * .85, weight: 800}) + T(lx, ly + fs, fmtV(excl[String(i)] || 0), {size: fs * .75, fill: MUTED}); });
        const h = (y1 - y0) * sc + oy * 2, pair = names.length === 2 ? i18n('Les aires sont exactes : chaque cercle et leur partie commune ont la taille de leurs nombres.') : i18n('Trois cercles ne peuvent pas toujours tomber juste : écart aux vrais nombres {e} % (les aires de chaque région comparées à leurs nombres).', {e: fmt(err * 100, 1)});
        const parts = Object.entries(excl).filter(([k]) => k.includes('&')).map(([k, v]) => `${k.split('&').map(q => names[+q]).join(' ∩ ')} : ${fmtV(v)}`).join(' · ');
        svg += lines(W / 2, h + fs * .8, wrap(pair, W * .95, fs * .78, 3), fs * .78, {weight: 700}) + lines(W / 2, h + fs * 3.4, wrap(parts, W * .95, fs * .72, 2), fs * .72, {fill: MUTED});
        return {h: h + fs * 5, svg: `<g data-pp-euler="${names.length}" data-err="${r2(err * 100)}">${svg}</g>`, legend: names.map((n, i) => ({label: `${n} (${fmtV(sets[i].size)})`, color: pick(spec, i, '')})), desc: pair};
    }
    const sampleEuler = () => ({o: {title: i18n('Ce que je sais de mes ancêtres (exemple inventé)')}, rows: [['Naissance datée', 40], ['Décès daté', 18], ['Lieu de naissance', 9], ['Naissance datée+Décès daté', 52], ['Naissance datée+Lieu de naissance', 31], ['Décès daté+Lieu de naissance', 6], ['Naissance datée+Décès daté+Lieu de naissance', 44]].map(([s, v]) => ({sets: s.split('+').map(i18n).join('+'), value: String(v)}))});
    async function eulerFrom(spec) {
        const {P} = await fam(), k = new Map(), A = i18n('Naissance datée'), B = i18n('Décès daté'), Cc = i18n('Lieu de naissance');
        P.forEach(p => { const s = [ok(p.by) && A, ok(p.dy) && B, p.bp && Cc].filter(Boolean).join('+'); if (s) k.set(s, (k.get(s) || 0) + 1); });
        if (!k.size) throw new Error(i18n('Rien à compter dans ta base.')); return {...spec, rows: [...k.entries()].map(([sets, v]) => ({sets, value: String(v)})), o: {...(spec.o || {}), title: i18n('Ce que je sais des personnes de ma base')}};
    }

    /* ═════════ 🧬 Carte de chaleur triée (classification hiérarchique) ═════════ */
    /** la classification ascendante : vecteurs → {order (indices des feuilles), root {a, b, h, i?}} ; linkage : average | complete | single */
    function hclust(V, linkage = 'average') {
        const n = V.length, dist = (u, v) => { let s = 0, c = 0; for (let k = 0; k < u.length; k++) if (ok(u[k]) && ok(v[k])) { s += (u[k] - v[k]) ** 2; c++; } return c ? Math.sqrt(s / c * u.length) : 1e6; };
        const D = Array.from({length: n}, (_, i) => Array.from({length: n}, (_, j) => (i === j ? 0 : dist(V[i], V[j]))));
        let cl = V.map((_, i) => ({i, h: 0, m: [i], size: 1}));
        while (cl.length > 1) { let bi = 0, bj = 1, bd = Infinity;
            for (let i = 0; i < cl.length; i++) for (let j = i + 1; j < cl.length; j++) { let d = linkage === 'single' ? Infinity : linkage === 'complete' ? -Infinity : 0;
                for (const a of cl[i].m) for (const b of cl[j].m) { const x = D[a][b]; d = linkage === 'single' ? Math.min(d, x) : linkage === 'complete' ? Math.max(d, x) : d + x; }
                if (linkage !== 'single' && linkage !== 'complete') d /= cl[i].m.length * cl[j].m.length; if (d < bd - 1e-12) { bd = d; bi = i; bj = j; } }
            const a = cl[bi], b = cl[bj], nn = {a, b, h: Math.max(bd, a.h, b.h), m: [...a.m, ...b.m]}; cl = cl.filter((_, k) => k !== bi && k !== bj); cl.push(nn); }
        const order = [], walk = c => { if (c.a) { walk(c.a); walk(c.b); } else order.push(c.i); }; if (cl[0]) walk(cl[0]);
        return {order, root: cl[0] || null};
    }
    /** le dendrogramme : pos(i) → place de la feuille ; horiz : les branches vers la gauche (lignes) ou vers le haut (colonnes) */
    function dendro(root, pos, len, base0, cross, horiz) {
        if (!root?.a) return ''; const H = root.h || 1; let s = '';
        const go = c => { if (!c.a) return pos(c.i); const p1 = go(c.a), p2 = go(c.b), d = base0 - c.h / H * len, d1 = base0 - (c.a.a ? c.a.h / H * len : 0), d2 = base0 - (c.b.a ? c.b.h / H * len : 0);
            s += horiz ? `<path d="M${pt(d1, p1)}L${pt(d, p1)}L${pt(d, p2)}L${pt(d2, p2)}" fill="none" stroke="${INK}" stroke-width=".8"/>` : `<path d="M${pt(p1, d1)}L${pt(p1, d)}L${pt(p2, d)}L${pt(p2, d2)}" fill="none" stroke="${INK}" stroke-width=".8"/>`; return (p1 + p2) / 2; };
        go(root); return s;
    }
    function clusterheat(spec, W, fs) {
        const o = spec.o || {}, rn = [], cn = [], cell = new Map();
        rowsOf(spec, 'rows', 6000).forEach(r => { const a = str(r.row, 50), b = str(r.col, 50), v = num(r.value); if (!a || !b || !ok(v)) return; if (!rn.includes(a) && rn.length < 60) rn.push(a); if (!cn.includes(b) && cn.length < 60) cn.push(b); cell.set(a + '\u0001' + b, v); });
        if (rn.length < 2 || cn.length < 2) return empty(W, fs, 'Ajoute un tableau : une ligne, une colonne et une valeur (au moins 2 lignes et 2 colonnes).');
        let M = rn.map(a => cn.map(b => (cell.has(a + '\u0001' + b) ? cell.get(a + '\u0001' + b) : o.missing === 'nan' ? NaN : 0)));
        const zs = v => { const f = v.filter(ok), m = f.reduce((s, x) => s + x, 0) / (f.length || 1), sd = Math.sqrt(f.reduce((s, x) => s + (x - m) ** 2, 0) / (f.length || 1)) || 1; return v.map(x => (ok(x) ? (x - m) / sd : NaN)); };
        if (o.norm === 'row') M = M.map(zs); else if (o.norm === 'col') { const T2 = cn.map((_, j) => zs(M.map(r => r[j]))); M = rn.map((_, i) => cn.map((_, j) => T2[j][i])); }
        const link = ['complete', 'single'].includes(o.linkage) ? o.linkage : 'average', HR = hclust(M, link), HC = hclust(cn.map((_, j) => M.map(r => r[j])), link);
        const ro = o.sortRows === false ? rn.map((_, i) => i) : HR.order, co = o.sortCols === false ? cn.map((_, j) => j) : HC.order, dg = o.dendro !== false;
        const lab = Math.min(W * .26, fs * 8), dL = dg ? Math.min(W * .14, fs * 5) : 0, colLab = Math.min(fs * 7, Math.max(...cn.map(c => textW(c, fs * .68))) + fs * .4), dT = dg ? Math.min(W * .12, fs * 4) : 0;
        const cw = (W - dL - lab - fs * .4) / cn.length, chh = clamp(cw, fs * .9, fs * 2.2), x0 = dL, y0 = dT + fs * .4, vals = M.flat().filter(ok), lo = Math.min(...vals), hi = Math.max(...vals);
        const cLo = color(o.lowColor, '#f7fbff'), cHi = color(o.highColor, '#08306b'), cMid = o.norm ? '#ffffff' : null, col = v => (!ok(v) ? '#dddddd' : cMid ? div(v / (Math.max(Math.abs(lo), Math.abs(hi)) || 1), cLo === '#f7fbff' ? '#2166ac' : cLo, cHi === '#08306b' ? '#b2182b' : cHi) : mix(cLo, cHi, (v - lo) / ((hi - lo) || 1)));
        let svg = `<g data-pp-rows="${esc(ro.map(i => rn[i]).join('|'))}" data-pp-cols="${esc(co.map(j => cn[j]).join('|'))}"></g>`;
        ro.forEach((i, a) => co.forEach((j, b) => { const v = M[i][j]; svg += `<rect x="${r1(x0 + b * cw)}" y="${r1(y0 + a * chh)}" width="${r1(cw + .3)}" height="${r1(chh + .3)}" fill="${col(v)}">${tip(`${rn[i]} × ${cn[j]} : ${ok(v) ? fmtV(v) : '—'}`)}</rect>`;
            if (o.numbers && cw > fs * 2 && chh > fs && ok(v)) svg += T(x0 + (b + .5) * cw, y0 + (a + .5) * chh, fmtV(v), {size: fs * .6, fill: L17.H.contrast(col(v))}); }));
        svg += `<rect x="${r1(x0)}" y="${r1(y0)}" width="${r1(cw * cn.length)}" height="${r1(chh * rn.length)}" fill="none" stroke="${INK}" stroke-width="1.2"/>`;
        ro.forEach((i, a) => { svg += T(x0 + cw * cn.length + fs * .3, y0 + (a + .5) * chh, cut(rn[i], lab - fs * .4, fs * .68), {anchor: 'start', size: fs * .68}); });
        co.forEach((j, b) => { const xx = x0 + (b + .5) * cw, yy = y0 + rn.length * chh + fs * .3; svg += T(xx, yy, cut(cn[j], colLab, fs * .68), {anchor: 'end', size: fs * .68, rotate: -90}); });
        if (dg) { const rp = new Map(ro.map((i, a) => [i, y0 + (a + .5) * chh])), cp = new Map(co.map((j, b) => [j, x0 + (b + .5) * cw]));
            if (o.sortRows !== false) svg += dendro(HR.root, i => rp.get(i), dL - fs * .3, dL - fs * .15, 0, true); if (o.sortCols !== false) svg += dendro(HC.root, j => cp.get(j), dT - fs * .2, y0 - fs * .15, 0, false); }
        const h = y0 + rn.length * chh + colLab + fs * .8;
        return {h, svg, legend: [{label: `${fmtV(lo)}`, color: col(lo)}, {label: `${fmtV(hi)}`, color: col(hi)}], desc: i18n('{r} lignes × {c} colonnes, rangées par ressemblance.', {r: String(rn.length), c: String(cn.length)})};
    }
    const sampleHeat = () => { const P = ['Murat', 'Salers', 'Aurillac', 'Riom', 'Mauriac', 'Vic', 'Allanche', 'Condat'], D0 = ['1700', '1730', '1760', '1790', '1820', '1850', '1880', '1910'], r = rnd('chaleur'), rows = [];
        P.forEach((p, i) => D0.forEach((d, j) => { const early = i % 2 === 0, v = Math.round((early ? (j < 4 ? 18 : 4) : (j < 4 ? 3 : 16)) + r() * 5); rows.push({row: p, col: d, value: String(v)}); })); return {o: {title: i18n('Événements par lieu et par époque (exemple inventé)')}, rows}; };
    async function heatFrom(spec) {
        const {D, ev} = await fam(), n = new Map(); ev.forEach(e => { const p = D.placeName(e[3]); if (p) n.set(p, (n.get(p) || 0) + 1); });
        const top = new Set([...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(x => x[0])), m = new Map(); ev.forEach(e => { const p = D.placeName(e[3]); if (!top.has(p)) return; const k = p + '\u0001' + Math.floor(e[1] / 25) * 25; m.set(k, (m.get(k) || 0) + 1); });
        if (top.size < 2) throw new Error(i18n('Pas assez de lieux dans ta base.')); const cols = [...new Set([...m.keys()].map(k => k.split('\u0001')[1]))].sort();
        return {...spec, rows: [...top].flatMap(p => cols.map(c => ({row: p, col: c, value: String(m.get(p + '\u0001' + c) || 0)}))), o: {...(spec.o || {}), title: i18n('Les lieux de ma base, quart de siècle par quart de siècle'), norm: 'row'}};
    }

    /* ═════════ ⛰ Courbes de niveau de densité ═════════ */
    const MS_SEG = {1: [[3, 2]], 2: [[2, 1]], 3: [[3, 1]], 4: [[0, 1]], 5: [[3, 0], [2, 1]], 6: [[0, 2]], 7: [[3, 0]], 8: [[3, 0]], 9: [[0, 2]], 10: [[0, 1], [3, 2]], 11: [[0, 1]], 12: [[3, 1]], 13: [[2, 1]], 14: [[3, 2]]};
    /** les traits d'une courbe de niveau (carrés qui marchent) : grille Z[j][i], seuil th, xy(i, j) → [x, y] */
    function iso(Z, th, xy) {
        let d = ''; const ny = Z.length, nx = Z[0].length;
        for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) { const a = Z[j][i], b = Z[j][i + 1], c = Z[j + 1][i + 1], e = Z[j + 1][i], k = (a >= th) * 8 + (b >= th) * 4 + (c >= th) * 2 + (e >= th) * 1; if (!MS_SEG[k]) continue;
            const at = s => { const f = (u, v) => (v === u ? .5 : (th - u) / (v - u)); return s === 0 ? xy(i + f(a, b), j) : s === 1 ? xy(i + 1, j + f(b, c)) : s === 2 ? xy(i + f(e, c), j + 1) : xy(i, j + f(a, e)); };
            MS_SEG[k].forEach(([s1, s2]) => { const p = at(s1), q = at(s2); d += `M${pt(p[0], p[1])}L${pt(q[0], q[1])}`; }); }
        return d;
    }
    function kdecontour(spec, W, fs) {
        const o = spec.o || {}, P = rowsOf(spec, 'rows', 4000).map(r => [num(r.x), num(r.y)]).filter(p => ok(p[0]) && ok(p[1]));
        if (P.length < 5) return empty(W, fs, 'Ajoute au moins cinq points : x et y (par exemple l’année de naissance et l’âge au décès).');
        const sd = a => { const m = a.reduce((s, v) => s + v, 0) / a.length; return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length) || 1; }, f = clamp(num(o.bw) || 1, .2, 4);
        const hx = 1.06 * sd(P.map(p => p[0])) * P.length ** -.2 * f, hy = 1.06 * sd(P.map(p => p[1])) * P.length ** -.2 * f;
        const xa = Math.min(...P.map(p => p[0])) - hx, xb = Math.max(...P.map(p => p[0])) + hx, ya = Math.min(...P.map(p => p[1])) - hy, yb = Math.max(...P.map(p => p[1])) + hy;
        const G = plot(W, fs, xa, xb, ya, yb, {h: clamp(W * .55, 180, 380), xFmt: axFmt(P.map(p => p[0])), yFmt: axFmt(P.map(p => p[1]))}), nx = 64, ny = 44, gx = i => xa + i / (nx - 1) * (xb - xa), gy = j => G.hi - j / (ny - 1) * (G.hi - G.lo);
        const dens = (x, y) => { let s = 0; for (const p of P) { const u = (x - p[0]) / hx, v = (y - p[1]) / hy, q = u * u + v * v; if (q < 16) s += Math.exp(-q / 2); } return s; };
        const Z = Array.from({length: ny}, (_, j) => Array.from({length: nx}, (_, i) => dens(gx(i), gy(j)))), nL = Math.round(clamp(num(o.levels) || 5, 2, 10));
        const dp = P.map(p => dens(p[0], p[1])).sort((a, b) => b - a), lev = Array.from({length: nL}, (_, k) => { const share = (k + 1) / (nL + 1); return dp[Math.min(dp.length - 1, Math.floor(share * dp.length))]; }).sort((a, b) => a - b);
        const c = color(o.color, '#6a4c93'), xy = (i, j) => [G.x(xa + i / (nx - 1) * (xb - xa)), G.top + j / (ny - 1) * G.ph];
        let svg = G.svg;
        if (o.fill !== false) { const cwp = G.pw / (nx - 1), chp = G.ph / (ny - 1); for (let j = 0; j + 1 < ny; j++) { let run = null; const flush = () => { if (run && run.k > 0) svg += `<rect x="${r1(G.L + run.i * cwp)}" y="${r1(G.top + j * chp)}" width="${r1(run.n * cwp + .3)}" height="${r1(chp + .3)}" fill="${c}" fill-opacity="${r2(run.k / (nL + 1) * .75)}"/>`; run = null; };
            for (let i = 0; i + 1 < nx; i++) { const v = (Z[j][i] + Z[j][i + 1] + Z[j + 1][i] + Z[j + 1][i + 1]) / 4, k = lev.filter(t => v >= t).length; if (run && run.k === k) run.n++; else { flush(); run = {i, n: 1, k}; } } flush(); } }
        lev.forEach((t, k) => { svg += `<path data-pp-level="${k}" d="${iso(Z, t, xy)}" fill="none" stroke="${c}" stroke-width="${r1(.8 + k * .25)}"/>`; });
        if (o.points !== false) svg += `<path d="${P.slice(0, 3000).map(p => `M${pt(G.x(p[0]) - 1.2, G.y(p[1]) - 1.2)}h2.4v2.4h-2.4z`).join('')}" fill="${INK}" fill-opacity=".55"/>`;
        svg += T(G.L + G.pw / 2, G.bottom - fs * .1, str(o.xLabel, 50), {size: fs * .75, fill: MUTED}) + T(fs * .5, G.top + G.ph / 2, str(o.yLabel, 50), {size: fs * .75, fill: MUTED, rotate: -90});
        return {h: G.bottom + fs * .8, svg, legend: [], desc: i18n('{n} points, {l} courbes de niveau (chacune entoure une part des points).', {n: String(P.length), l: String(nL)})};
    }
    const sampleKde = () => { const r = rnd('densite'), g = () => { let s = 0; for (let i = 0; i < 6; i++) s += r(); return s - 3; }, rows = [];
        for (let i = 0; i < 160; i++) { const late = i % 3 === 0, x = Math.round(late ? 1870 + g() * 18 : 1780 + g() * 22), y = Math.round(clamp(late ? 68 + g() * 9 : 52 + g() * 14, 1, 100)); rows.push({x: String(x), y: String(y)}); }
        return {o: {title: i18n('Année de naissance et âge au décès (exemple inventé)'), xLabel: i18n('Année de naissance'), yLabel: i18n('Âge au décès')}, rows}; };
    async function kdeFrom(spec) { const {P} = await fam(), rows = P.filter(p => ok(p.by) && ok(p.dy) && p.dy >= p.by).map(p => ({x: String(p.by), y: String(p.dy - p.by)})); if (rows.length < 5) throw new Error(i18n('Il faut au moins cinq personnes avec une naissance et un décès datés.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Année de naissance et âge au décès dans ma base'), xLabel: i18n('Année de naissance'), yLabel: i18n('Âge au décès')}}; }

    /* ═════════ 🌫 Incertitude en dégradé ═════════ */
    const ZQ = {50: .6745, 80: 1.2816, 95: 1.96};
    function fanchart(spec, W, fs) {
        const o = spec.o || {}, R0 = rowsOf(spec).map(r => ({x: num(r.x) || yearOf0(r.x), m: num(r.value), a: num(r.actual), b: {50: [num(r.lo50), num(r.hi50)], 80: [num(r.lo80), num(r.hi80)], 95: [num(r.lo95), num(r.hi95)]}})).filter(r => ok(r.x) && (ok(r.m) || ok(r.a))).sort((u, v) => u.x - v.x);
        if (R0.length < 2) return empty(W, fs, 'Ajoute des lignes : x (une année), l’estimation, et ses intervalles (bas et haut à 50, 80, 95 %).');
        const vals = R0.flatMap(r => [r.m, r.a, ...Object.values(r.b).flat()]).filter(ok), G = plot(W, fs, R0[0].x, R0.at(-1).x, Math.min(...vals), Math.max(...vals), {h: clamp(W * .42, 160, 320), yFmt: fmtV});
        const c = color(o.bandColor, '#2a6fdb'), cl = color(o.lineColor, '#1d1d1f'), ca = color(o.actualColor, '#d9480f'), est = R0.filter(r => ok(r.m)), grad = o.style === 'gradient';
        let svg = G.svg;
        const area = (lo, hi, op, key) => { const L = est.filter(r => ok(lo(r)) && ok(hi(r))); if (L.length < 2) return ''; return `<path data-pp-band="${key}" d="M${L.map(r => pt(G.x(r.x), G.y(hi(r)))).join('L')}L${L.slice().reverse().map(r => pt(G.x(r.x), G.y(lo(r)))).join('L')}Z" fill="${c}" fill-opacity="${r2(op)}"/>`; };
        if (grad) { const sig = (r, up) => { for (const q of [95, 80, 50]) { const v = r.b[q][up ? 1 : 0]; if (ok(v)) return Math.abs(v - r.m) / ZQ[q]; } return NaN; }, n = 14;
            for (let k = n; k >= 1; k--) { const z = k / n * 2.4; svg += area(r => r.m - z * sig(r, false), r => r.m + z * sig(r, true), .09, 'g' + k); } }
        else [[95, .16], [80, .24], [50, .36]].forEach(([q, op]) => { svg += area(r => r.b[q][0], r => r.b[q][1], op, String(q)); });
        if (est.length > 1) svg += `<polyline points="${est.map(r => pt(G.x(r.x), G.y(r.m))).join(' ')}" fill="none" stroke="${cl}" stroke-width="2" stroke-dasharray="${o.dash === false ? '' : '6 3'}"/>`;
        const act = R0.filter(r => ok(r.a)); if (act.length) svg += `<polyline points="${act.map(r => pt(G.x(r.x), G.y(r.a))).join(' ')}" fill="none" stroke="${ca}" stroke-width="2.4"/>` + act.map(r => `<rect x="${r1(G.x(r.x) - 2.5)}" y="${r1(G.y(r.a) - 2.5)}" width="5" height="5" fill="${ca}"/>`).join('');
        const unit = str(o.unit, 20); if (unit) svg += T(G.L - fs * .3, G.top - fs * .2, unit, {anchor: 'end', size: fs * .7, fill: MUTED});
        return {h: G.bottom + fs * .4, svg, legend: [{label: i18n('Estimation'), color: cl}, ...(act.length ? [{label: i18n('Valeurs connues'), color: ca}] : []), {label: grad ? i18n('Incertitude (plus c’est pâle, moins c’est probable)') : i18n('Intervalles à 50, 80 et 95 %'), color: c}], desc: i18n('{n} points.', {n: String(R0.length)})};
    }
    const sampleFan = () => { const rows = []; [[1800, 620], [1820, 660], [1840, 710], [1860, 690], [1880, 640]].forEach(([x, a]) => rows.push({x: String(x), actual: String(a), value: '', lo50: '', hi50: '', lo80: '', hi80: '', lo95: '', hi95: ''}));
        rows[rows.length - 1].value = '640'; for (let x = 1890; x <= 1950; x += 10) { const k = (x - 1880) / 10, m = 640 - k * 22, s = 12 * Math.sqrt(k) + 6 * k; rows.push({x: String(x), actual: '', value: String(m), lo50: String(Math.round(m - .67 * s)), hi50: String(Math.round(m + .67 * s)), lo80: String(Math.round(m - 1.28 * s)), hi80: String(Math.round(m + 1.28 * s)), lo95: String(Math.round(m - 1.96 * s)), hi95: String(Math.round(m + 1.96 * s))}); }
        return {o: {title: i18n('Les habitants de Murat : connus, puis estimés (exemple inventé)'), unit: i18n('habitants')}, rows}; };
    async function fanFrom(spec) {
        const {P} = await fam(), by = new Map(); P.forEach(p => { if (ok(p.by) && ok(p.dy) && p.dy >= p.by) { const d = Math.floor(p.by / 25) * 25; by.set(d, [...(by.get(d) || []), p.dy - p.by]); } });
        const q = (a, f) => a[Math.min(a.length - 1, Math.max(0, Math.round(f * (a.length - 1))))], rows = [...by.entries()].filter(([, a]) => a.length >= 3).sort((u, v) => u[0] - v[0]).map(([x, a]) => { a.sort((u, v) => u - v); return {x: String(x), value: String(q(a, .5)), lo50: String(q(a, .25)), hi50: String(q(a, .75)), lo80: String(q(a, .1)), hi80: String(q(a, .9)), lo95: String(q(a, .025)), hi95: String(q(a, .975)), actual: ''}; });
        if (rows.length < 2) throw new Error(i18n('Il faut au moins cinq personnes avec une naissance et un décès datés.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('L’âge au décès selon l’époque de naissance (médiane et dispersion)'), unit: i18n('ans')}};
    }

    /* ═════════ 📈 Tableau à mini-courbes ═════════ */
    const trendOf = v => { const n = v.length; if (n < 2) return {k: 'flat', s: 0}; const mx = (n - 1) / 2, my = v.reduce((s, x) => s + x, 0) / n; let a = 0, b = 0; v.forEach((y, i) => { a += (i - mx) * (y - my); b += (i - mx) ** 2; }); const sl = a / (b || 1), rel = sl * (n - 1) / (Math.abs(my) || 1);
        return {k: rel > .15 ? 'up' : rel > .05 ? 'up2' : rel < -.15 ? 'down' : rel < -.05 ? 'down2' : 'flat', s: rel}; };
    const ARROW = {up: '↑', up2: '↗', flat: '→', down2: '↘', down: '↓'};
    function sparktable(spec, W, fs) {
        const o = spec.o || {}; let R0 = rowsOf(spec, 'rows', 200).map(r => ({n: str(r.name, 60), v: listOf(r.values).slice(0, 400)})).filter(r => r.n && r.v.length);
        if (!R0.length) return empty(W, fs, 'Ajoute des lignes : un nom et ses valeurs dans l’ordre (3 5 8 6…).');
        R0.forEach(r => { r.last = r.v.at(-1); r.t = trendOf(r.v); }); if (o.sort === 'last') R0.sort((a, b) => b.last - a.last); else if (o.sort === 'trend') R0.sort((a, b) => b.t.s - a.t.s); else if (o.sort === 'name') R0.sort((a, b) => a.n.localeCompare(b.n));
        const rh = fs * 1.9, cN = W * .3, cS = W * .32, cL = W * .12, cB = W * .16, x1 = cN, x2 = x1 + cS + fs * .4, x3 = x2 + cL, x4 = x3 + cB, mx = Math.max(...R0.map(r => Math.abs(r.last))) || 1;
        const cLine = color(o.lineColor, '#4e79a7'), cUp = color(o.upColor, '#2e7d4f'), cDn = color(o.downColor, '#c0392b'), cBar = color(o.barColor, '#9aa3b5'), unit = str(o.unit, 16);
        let svg = [[0, i18n('Nom'), 'start'], [x1, i18n('Évolution'), 'start'], [x2 + cL - fs * .3, i18n('Dernière'), 'end'], [x3, i18n('Taille'), 'start'], [W - 2, i18n('Tendance'), 'end']].map(([x, t, an]) => T(x, fs * .6, t, {anchor: an, size: fs * .7, weight: 800, fill: MUTED})).join('');
        svg += `<line x1="0" x2="${r1(W)}" y1="${r1(fs * 1.3)}" y2="${r1(fs * 1.3)}" stroke="${INK}" stroke-width="1.4"/>`;
        R0.forEach((r, i) => { const y = fs * 1.4 + i * rh, cy = y + rh / 2, lo = Math.min(...r.v), hi = Math.max(...r.v), sx = k => x1 + (r.v.length > 1 ? k / (r.v.length - 1) : .5) * (cS - 6) + 3, sy = v => y + rh - 4 - (hi > lo ? (v - lo) / (hi - lo) : .5) * (rh - 8);
            const tc = r.t.k.startsWith('up') ? cUp : r.t.k.startsWith('down') ? cDn : MUTED, im = r.v.indexOf(hi), il = r.v.indexOf(lo);
            if (i % 2) svg += `<rect x="0" y="${r1(y)}" width="${r1(W)}" height="${r1(rh)}" fill="#f3f4f6"/>`;
            svg += `<g data-pp-row="${i}" data-pp-trend="${r.t.k}">${tip(`${r.n} : ${r.v.map(fmtV).join(' · ')}`)}${T(0, cy, cut(r.n, cN - fs * .4, fs * .78), {anchor: 'start', size: fs * .78, weight: 600})}`
                + `<polyline points="${r.v.map((v, k) => pt(sx(k), sy(v))).join(' ')}" fill="none" stroke="${cLine}" stroke-width="1.4"/><rect x="${r1(sx(im) - 2)}" y="${r1(sy(hi) - 2)}" width="4" height="4" fill="${cUp}"/><rect x="${r1(sx(il) - 2)}" y="${r1(sy(lo) - 2)}" width="4" height="4" fill="${cDn}"/>`
                + T(x2 + cL - fs * .3, cy, `${fmtV(r.last)}${unit && W >= 500 ? ' ' + unit : ''}`, {anchor: 'end', size: fs * .76, weight: 700})
                + `<rect x="${r1(x3)}" y="${r1(cy - rh * .22)}" width="${r1(Math.max(1, (cB - fs * .6) * Math.abs(r.last) / mx))}" height="${r1(rh * .44)}" fill="${cBar}"/>`
                + T(W - 2, cy, `${ARROW[r.t.k]}${W >= 500 ? ' ' + (r.t.s >= 0 ? '+' : '') + fmt(r.t.s * 100, 0) + ' %' : ''}`, {anchor: 'end', size: fs * .9, weight: 800, fill: tc}) + '</g>'; });
        const h = fs * 1.4 + R0.length * rh; svg += `<line x1="0" x2="${r1(W)}" y1="${r1(h)}" y2="${r1(h)}" stroke="${INK}" stroke-width="1.4"/>`; void x4;
        return {h: h + fs * .6, svg, legend: [], desc: i18n('{n} lignes.', {n: String(R0.length)})};
    }
    const sampleSpark = () => ({o: {title: i18n('Les naissances par décennie, nom par nom (exemple inventé)')}, rows: [['MAZAUD', '2 3 5 6 8 9 12 11'], ['LACOMBE', '9 8 8 7 5 4 3 2'], ['DURAND', '4 5 4 6 5 5 6 5'], ['VALOMBRE', '1 1 2 4 3 6 7 10']].map(([name, values]) => ({name, values}))});
    async function sparkFrom(spec) {
        const {P} = await fam(), by = new Map(); P.forEach(p => { const l = String(p.l || '').toUpperCase().trim(); if (l && ok(p.by)) { if (!by.has(l)) by.set(l, []); by.get(l).push(p.by); } });
        const top = [...by.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 12); if (!top.length) throw new Error(i18n('Pas assez de naissances datées dans ta base.'));
        const all = top.flatMap(x => x[1]), a = Math.floor(Math.min(...all) / 25) * 25, b = Math.floor(Math.max(...all) / 25) * 25;
        return {...spec, rows: top.map(([n, ys]) => { const v = []; for (let d = a; d <= b; d += 25) v.push(ys.filter(y => y >= d && y < d + 25).length); return {name: n, values: v.join(' ')}; }), o: {...(spec.o || {}), title: i18n('Les naissances par quart de siècle, nom par nom ({a}–{b})', {a: String(a), b: String(b + 24)})}};
    }

    /* ═════════ ⬡ Mosaïque de Voronoï pondérée ═════════ */
    /** la partie d'un polygone convexe où a·x + b·y ≤ c */
    function clipHalf(Pg, a, b, c) { const out = []; for (let i = 0; i < Pg.length; i++) { const p = Pg[i], q = Pg[(i + 1) % Pg.length], fp = a * p[0] + b * p[1] - c, fq = a * q[0] + b * q[1] - c; if (fp <= 0) out.push(p); if ((fp < 0 && fq > 0) || (fp > 0 && fq < 0)) { const t = fp / (fp - fq); out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); } } return out; }
    /** le diagramme de puissance : la cellule de chaque site (x, y, w) dans le polygone */
    const powerCells = (S, Pg) => S.map((s, i) => { let c = Pg; for (let j = 0; j < S.length && c.length > 2; j++) { if (j === i) continue; const t = S[j]; c = clipHalf(c, 2 * (t[0] - s[0]), 2 * (t[1] - s[1]), t[0] * t[0] + t[1] * t[1] - t[2] - s[0] * s[0] - s[1] * s[1] + s[2]); } return c.length > 2 ? c : []; });
    const shapeOf = (shape, Rr, cx, cy) => (shape === 'square' ? [[cx - Rr, cy - Rr], [cx + Rr, cy - Rr], [cx + Rr, cy + Rr], [cx - Rr, cy + Rr]] : Array.from({length: shape === 'hexagon' ? 6 : 64}, (_, k) => polar(cx, cy, Rr, k * 360 / (shape === 'hexagon' ? 6 : 64) - 90)));
    /** 🗺 la mosaïque : weights → [{cell, area, target}] (Nocaj et Brandes : sites aux centres, poids ajustés aux aires voulues) ; err = écart total */
    function voronoiTreemap(weights, Pg, seed = 'voronoi', maxIt = 600) {
        const n = weights.length, tot = polyArea(Pg), sw = weights.reduce((s, v) => s + v, 0) || 1, tg = weights.map(w => w / sw * tot), r = rnd(seed);
        const xs = Pg.map(p => p[0]), ys = Pg.map(p => p[1]);
        const S = []; while (S.length < n) { const x = Math.min(...xs) + r() * (Math.max(...xs) - Math.min(...xs)), y = Math.min(...ys) + r() * (Math.max(...ys) - Math.min(...ys)); if (centroidIn(Pg, x, y)) S.push([x, y, tot / n / Math.PI * .1]); }
        let cells = powerCells(S, Pg), err = 1, best = null;
        for (let it = 0; it < maxIt; it++) {
            const A = cells.map(polyArea), rel = Math.max(...A.map((a, i) => Math.abs(a / tg[i] - 1))); err = A.reduce((s, a, i) => s + Math.abs(a - tg[i]), 0) / (2 * tot);
            if (!best || rel < best.rel) best = {err, rel, cells: cells.map(c => c.slice()), A};
            if (rel < .015) break;
            cells.forEach((c, i) => { if (c.length > 2) { const [x, y] = centroid(c); S[i][0] = x; S[i][1] = y; } });
            S.forEach((s, i) => { const a = A[i] || tot / n / 50; s[2] = Math.max(s[2] * clamp(tg[i] / a, .7, 1.4), 1e-6); });
            for (let pass = 0; pass < 4; pass++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if (i === j) continue; const d2 = (S[i][0] - S[j][0]) ** 2 + (S[i][1] - S[j][1]) ** 2; if (S[i][2] - S[j][2] > d2 * .98) S[j][2] = S[i][2] - d2 * .98; }
            cells = powerCells(S, Pg); }
        return {cells: best.cells.map((c, i) => ({cell: c, area: best.A[i], target: tg[i]})), err: best.err};
    }
    const centroidIn = (Pg, x, y) => { let s = 0; for (let i = 0; i < Pg.length; i++) { const p = Pg[i], q = Pg[(i + 1) % Pg.length]; s += Math.sign((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])); } return Math.abs(s) === Pg.length; };
    function voronoitree(spec, W, fs) {
        const o = spec.o || {}, R0 = rowsOf(spec, 'rows', 60).map(r => ({n: str(r.name, 60), w: num(r.weight), g: str(r.group, 40)})).filter(r => r.n && ok(r.w) && r.w > 0);
        if (R0.length < 2) return empty(W, fs, 'Ajoute au moins deux lignes : un nom et un poids (le nombre de personnes, une surface…).');
        const Rr = Math.min(W / 2 - 4, 300), cx = W / 2, cy = Rr + 4, Pg = shapeOf(o.shape || 'circle', Rr, cx, cy), V = voronoiTreemap(R0.map(r => r.w), Pg, 'pp' + R0.map(r => r.n).join('|'));
        const groups = [...new Set(R0.map(r => r.g))], tot = R0.reduce((s, r) => s + r.w, 0); let svg = '';
        V.cells.forEach((c, i) => { if (!c.cell.length) return; const r = R0[i], col = pick(spec, groups.length > 1 ? groups.indexOf(r.g) : i, ''); svg += `<path data-pp-cell="${i}" data-area="${r1(c.area)}" data-target="${r1(c.target)}" d="${pathOf(c.cell)}" fill="${col}" fill-opacity="${groups.length > 1 ? r2(.45 + .5 * (i % 3) / 3) : .8}" stroke="${color(o.lineColor, '#ffffff')}" stroke-width="2">${tip(`${r.n} : ${fmtV(r.w)} (${fmt(r.w / tot * 100, 1)} %)`)}</path>`; });
        svg += `<path d="${pathOf(Pg)}" fill="none" stroke="${INK}" stroke-width="2"/>`;
        if (o.labels !== false) V.cells.forEach((c, i) => { if (!c.cell.length) return; const [x, y] = centroid(c.cell), s = Math.sqrt(c.area), f = clamp(s / 6, fs * .5, fs * 1.1); if (s < fs * 2.2) return; svg += T(x, y - f * .3, cut(R0[i].n, s * .9, f), {size: f, weight: 700, fill: L17.H.contrast(pick(spec, groups.length > 1 ? groups.indexOf(R0[i].g) : i, ''))}) + T(x, y + f * .85, `${fmt(R0[i].w / tot * 100, 0)} %`, {size: f * .8, fill: L17.H.contrast(pick(spec, groups.length > 1 ? groups.indexOf(R0[i].g) : i, ''))}); });
        const note = i18n('Chaque case a l’aire de son poids (écart {e} %).', {e: fmt(V.err * 100, 1)}); svg += T(W / 2, 2 * Rr + fs * 1.4, note, {size: fs * .75, fill: MUTED});
        return {h: 2 * Rr + fs * 2.4, svg: `<g data-pp-err="${r2(V.err * 100)}">${svg}</g>`, legend: groups.length > 1 ? groups.map((g, k) => ({label: g || '—', color: pick(spec, k, '')})) : [], desc: note};
    }
    const sampleVoro = () => ({o: {title: i18n('Qui porte quel nom ? (exemple inventé)')}, rows: [['MAZAUD', 48, 'Côté père'], ['DURAND', 22, 'Côté père'], ['LACOMBE', 31, 'Côté mère'], ['VALOMBRE', 12, 'Côté mère'], ['Autres noms côté père', 9, 'Côté père'], ['Autres noms côté mère', 14, 'Côté mère']].map(([name, w, g]) => ({name: name.replace(/^Autres noms côté (père|mère)$/, m => i18n(m)), weight: String(w), group: i18n(g)}))});
    async function voroFrom(spec) { const {P} = await fam(), by = new Map(); P.forEach(p => { const l = String(p.l || '').toUpperCase().trim(); if (l) by.set(l, (by.get(l) || 0) + 1); }); const top = [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 24); if (top.length < 2) throw new Error(i18n('Rien à compter dans ta base.'));
        return {...spec, rows: top.map(([name, w]) => ({name, weight: String(w), group: ''})), o: {...(spec.o || {}), title: i18n('Les noms de famille de ma base')}}; }

    /* ═════════ ✴ Étoiles de comparaison ═════════ */
    function starglyphs(spec, W, fs) {
        const o = spec.o || {}, items = [], meas = [], V = new Map();
        rowsOf(spec, 'rows', 4000).forEach(r => { const it = str(r.item, 60), me = str(r.measure, 40), v = num(r.value); if (!it || !me || !ok(v)) return; if (!items.includes(it) && items.length < 60) items.push(it); if (!meas.includes(me) && meas.length < 12) meas.push(me); V.set(it + '\u0001' + me, v); });
        if (items.length < 1 || meas.length < 3) return empty(W, fs, 'Ajoute des lignes : un élément, une mesure (au moins trois mesures) et une valeur.');
        const mx = meas.map(m => Math.max(...items.map(i => V.get(i + '\u0001' + m)).filter(ok), 0)), gmax = Math.max(...mx) || 1, norm = (v, k) => (!ok(v) ? 0 : clamp(v / ((o.scale === 'global' ? gmax : mx[k]) || 1), 0, 1));
        const cols = clamp(Math.round(num(o.cols)) || Math.floor(W / (fs * 9)), 2, 8), cw = W / cols, Rr = cw / 2 - fs * 1.1, ch = 2 * Rr + fs * 2.6, c = color(o.color, '#e15759'), ang = k => -90 + k * 360 / meas.length;
        let svg = '', y0 = 0;
        if (o.key !== false) { const kr = Math.min(W / 2 - fs * 6, fs * 6), kx = W / 2, ky = kr + fs * 1.2; meas.forEach((m, k) => { const [x, y] = polar(kx, ky, kr, ang(k)), [lx, ly] = polar(kx, ky, kr + fs * .6, ang(k)), co = Math.cos(ang(k) * RAD); svg += `<line x1="${r1(kx)}" y1="${r1(ky)}" x2="${r1(x)}" y2="${r1(y)}" stroke="${MUTED}"/>` + T(lx, ly, cut(`${m} (${fmtV(o.scale === 'global' ? gmax : mx[k])})`, fs * 9, fs * .66), {anchor: co > .3 ? 'start' : co < -.3 ? 'end' : 'middle', size: fs * .66, fill: MUTED}); }); y0 = 2 * kr + fs * 2.6; }
        items.forEach((it, i) => { const cx = (i % cols + .5) * cw, cy = y0 + Math.floor(i / cols) * ch + Rr + fs * .3, P = meas.map((m, k) => polar(cx, cy, Rr * norm(V.get(it + '\u0001' + m), k), ang(k)));
            svg += `<g data-pp-star="${i}">${tip(`${it} — ${meas.map((m, k) => `${m} : ${ok(V.get(it + '\u0001' + m)) ? fmtV(V.get(it + '\u0001' + m)) : '—'}`).join(' · ')}`)}${meas.map((_, k) => { const [x, y] = polar(cx, cy, Rr, ang(k)); return `<line x1="${r1(cx)}" y1="${r1(cy)}" x2="${r1(x)}" y2="${r1(y)}" stroke="${LINE}" stroke-width=".7"/>`; }).join('')}`
                + `<polygon points="${P.map(p => pt(p[0], p[1])).join(' ')}" fill="${o.byItem ? pick(spec, i, '') : c}" fill-opacity=".55" stroke="${INK}" stroke-width="1.1"/>${T(cx, cy + Rr + fs * .95, cut(it, cw - fs * .4, fs * .72), {size: fs * .72, weight: 700})}</g>`; });
        return {h: y0 + Math.ceil(items.length / cols) * ch, svg, legend: [], desc: i18n('{n} éléments, {m} mesures.', {n: String(items.length), m: String(meas.length)})};
    }
    const sampleStars = () => { const M = ['Personnes', 'Enfants par couple', 'Âge au décès', 'Lieux', 'Siècles couverts'], D0 = {MAZAUD: [48, 5.2, 61, 9, 3], LACOMBE: [31, 4.1, 58, 5, 2], DURAND: [22, 6.3, 55, 12, 3], VALOMBRE: [12, 3.2, 67, 3, 1]}, rows = [];
        Object.entries(D0).forEach(([it, v]) => M.forEach((m, k) => rows.push({item: it, measure: i18n(m), value: String(v[k])}))); return {o: {title: i18n('Les familles côte à côte (exemple inventé)')}, rows}; };
    async function starsFrom(spec) {
        const {D, P, ev} = await fam(), by = new Map(); P.forEach(p => { const l = String(p.l || '').toUpperCase().trim(); if (l) { if (!by.has(l)) by.set(l, []); by.get(l).push(p); } });
        const top = [...by.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 12); if (!top.length) throw new Error(i18n('Rien à compter dans ta base.'));
        const rows = [], M = [i18n('Personnes'), i18n('Enfants par couple'), i18n('Âge au décès'), i18n('Lieux')];
        top.forEach(([l, L]) => { const ages = L.filter(p => ok(p.by) && ok(p.dy) && p.dy >= p.by).map(p => p.dy - p.by), par = L.filter(p => D.kids.has(p.id)), kids = par.reduce((s, p) => s + D.kids.get(p.id).length, 0), ids = new Set(L.map(p => p.id)), pl = new Set(ev.filter(e => ids.has(e[0])).map(e => e[3]));
            [L.length, par.length ? kids / par.length : 0, ages.length ? ages.reduce((s, v) => s + v, 0) / ages.length : 0, pl.size].forEach((v, k) => rows.push({item: l, measure: M[k], value: String(r1(v))})); });
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les familles de ma base côte à côte')}};
    }

    /* ═════════ ⚖ Courbe de Lorenz : n'importe quelle valeur (lot17b) ═════════ */
    async function lorenzFrom(spec, key) {
        const {D, P, ev} = await fam(), vals = [];
        if (key === 'kids') P.filter(p => D.kids.has(p.id)).forEach(p => vals.push([D.nameOf(p), D.kids.get(p.id).length]));
        else if (key === 'life') P.filter(p => ok(p.by) && ok(p.dy) && p.dy >= p.by).forEach(p => vals.push([D.nameOf(p), p.dy - p.by]));
        else if (key === 'surn') { const m = new Map(); P.forEach(p => { const l = String(p.l || '').toUpperCase().trim(); if (l) m.set(l, (m.get(l) || 0) + 1); }); m.forEach((v, l) => vals.push([l, v])); }
        else { const m = new Map(); ev.forEach(e => { const n = D.placeName(e[3]); if (n) m.set(n, (m.get(n) || 0) + 1); }); m.forEach((v, l) => vals.push([l, v])); }
        if (vals.length < 2) throw new Error(i18n('Rien à compter dans ta base.'));
        const T0 = {kids: 'Les enfants par parent : la descendance était-elle partagée également ?', life: 'L’âge au décès : les vies étaient-elles d’égale longueur ?', surn: 'Les noms de famille : quelques noms portés par beaucoup ?', place: 'Les lieux : la famille concentrée en quelques endroits ?'}[key];
        return {...spec, rows: vals.slice(0, 5000).map(([name, v]) => ({name, value: String(v), year: '', group: ''})), o: {...(spec.o || {}), title: i18n(T0), unit: {kids: i18n('enfants'), life: i18n('ans'), surn: i18n('personnes'), place: i18n('événements')}[key]}};
    }
    function lorenzGeneric() {
        const L = K.lorenz; if (!L || L._pp) return; L._pp = true;
        L.label = 'Courbe de Lorenz (partage de n’importe quelle valeur, indice de Gini)';
        L.help = 'Montre si une valeur est partagée également : plus la courbe s’éloigne de la diagonale, plus quelques-uns ont beaucoup. L’indice de Gini résume (0 = tous pareils, 1 = un seul a tout). Héritages, enfants par parent, âges au décès, noms, lieux, ou n’importe quel tableau de valeurs.';
        const prev = L.app; L.app = appOf('lorenz', [['her', '🏛 Les successions de ma base (valeur des biens)', async (s, k) => prev.fill(s, k)], ['kids', '👪 Les enfants par parent', lorenzFrom], ['life', '⏳ L’âge au décès', lorenzFrom], ['surn', '🔤 Les personnes par nom de famille', lorenzFrom], ['place', '📍 Les événements par lieu', lorenzFrom]]);
    }

    /* ═════════ Le catalogue ═════════ */
    const COLOR = (k, label, def) => C(k, label, 'color', {def});
    const NEW = {
        windrose: {icon: '🧭', label: 'Rose des vents (direction et vitesse, mois par mois)', group: 'Climat et ciel', render: windrose, legend: 'bottom', sample: sampleWind,
            help: 'D’où venait le vent, et à quelle vitesse : une branche par direction, découpée en classes de vitesse ; toute l’année, un mois, ou les 12 mois en petites roses. Les packs de la Météo d’autrefois n’ont pas la direction du vent : remplis le tableau (relevés d’un journal, d’un registre).',
            grids: [{key: 'rows', label: 'Les relevés', cols: [C('month', 'Mois (1 à 12)', 'number'), C('dir', 'Direction (N, NE… ou degrés)'), C('speed', 'Vitesse', 'number'), C('count', 'Combien de fois', 'number')]}],
            options: [C('by', 'Montrer', 'select', {choices: [['', 'Une rose'], ['months', 'Les 12 mois (petites roses)']]}), C('month', 'Mois (vide = toute l’année)', 'number', {min: 1, max: 12}), C('sectors', 'Directions', 'select', {choices: [['', '16 directions'], ['8', '8 directions']]}), C('classes', 'Classes de vitesse (séparées par des virgules)', 'text', {def: '10, 20, 30, 50'}), C('unit', 'Unité de vitesse'), COLOR('lowColor', 'Couleur des vents faibles', '#9ecae1'), COLOR('highColor', 'Couleur des vents forts', '#08306b')]},
        climograph: {icon: '🌡', label: 'Climatogramme (températures et pluie, façon Walter-Lieth)', group: 'Climat et ciel', render: climograph, legend: 'bottom', sample: sampleClim,
            help: 'Le climat d’un lieu en un coup d’œil : la courbe des températures moyennes et les barres de pluie de chaque mois, à l’échelle de Walter-Lieth (2 mm de pluie pour 1 °C). Quand la courbe passe au-dessus des barres, le mois est sec.',
            grids: [{key: 'rows', label: 'Les mois', cols: [C('month', 'Mois (1 à 12)', 'number'), C('temp', 'Température moyenne', 'number', {unit: '°C'}), C('rain', 'Pluie', 'number', {unit: 'mm'})]}],
            options: [C('place', 'Lieu'), C('period', 'Période'), C('zones', 'Mois secs et humides en couleur', 'check', {def: true}), C('compress', 'Au-dessus de 100 mm, échelle réduite (1 pour 10)', 'check', {def: true}), COLOR('tempColor', 'Couleur des températures', '#c0392b'), COLOR('rainColor', 'Couleur de la pluie', '#2a6fdb'), C('source', 'Source')]},
        stripes: {icon: '▥', label: 'Bandes du climat (une bande par année, du bleu au rouge)', group: 'Climat et ciel', render: stripes, time: stripesTime, noLegend: true, sample: sampleStripes,
            help: 'Une bande par année, bleue quand l’année a été plus froide que la période de référence, rouge quand elle a été plus chaude. Le réchauffement se lit sans un chiffre. Les séries de l’app (France, Belgique, Suisse, Angleterre depuis 1659) ou la station de la Météo d’autrefois.',
            grids: [{key: 'rows', label: 'Les années', cols: [C('year', 'Année', 'number'), C('value', 'Température ou écart (°C)', 'number')]}],
            options: [C('refFrom', 'Période de référence : de', 'number'), C('refTo', 'à', 'number'), C('range', 'Écart du plus foncé (°C, 0 = automatique)', 'number', {min: 0, max: 10}), C('labels', 'Écrire les années', 'check', {def: true}), C('line', 'Ajouter la courbe', 'check'), COLOR('coldColor', 'Couleur du froid', '#08306b'), COLOR('hotColor', 'Couleur du chaud', '#67000d'), C('source', 'Source')]},
        tempspiral: {icon: '🌀', label: 'Spirale des températures (un tour par année)', group: 'Climat et ciel', render: tempspiral, time: tempTime, legend: 'bottom', sample: sampleSpiral,
            help: 'Un tour par année, un point par jour : en anneaux, la température donne la distance au centre et chaque année a sa couleur ; en spirale, les années s’enroulent vers l’extérieur et la couleur dit la température.',
            grids: [{key: 'rows', label: 'Les jours', cols: [C('date', 'Date (1880-05-03)'), C('temp', 'Température (°C)', 'number')]}],
            options: [C('layout', 'Forme', 'select', {choices: [['', 'Anneaux (rayon = température)'], ['spiral', 'Spirale (couleur = température)']]}), C('dots', 'Un point par jour', 'check'), COLOR('oldColor', 'Couleur des premières années', '#4e79a7'), COLOR('newColor', 'Couleur des dernières années', '#e15759'), COLOR('coldColor', 'Couleur du froid', '#2166ac'), COLOR('hotColor', 'Couleur du chaud', '#b2182b')]},
        sunyear: {icon: '☀', label: 'Le soleil sur l’année (lever, coucher, durée du jour)', group: 'Climat et ciel', render: sunyear, legend: 'bottom', sample: sampleSun,
            help: 'Pour un lieu et une année : chaque jour, l’heure du lever et du coucher du soleil (le jour en clair, la nuit en sombre, l’aube et le crépuscule entre les deux), et la durée du jour, comparée à d’autres lieux. Calculé sur l’ordinateur (méthode de la NOAA), sans aucune donnée.',
            grids: [{key: 'places', label: 'Les lieux (le premier est dessiné)', cols: [C('name', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number')]}],
            options: [C('year', 'Année', 'number', {min: 1583, max: 2200}), C('tz', 'Heure', 'select', {choices: [['', 'Heure légale (France), sinon heure solaire'], ['solar', 'Heure solaire du lieu'], ['utc', 'Heure TU']]}), C('twilight', 'Aube et crépuscule civils', 'check', {def: true}), C('length', 'Courbe de la durée du jour', 'check', {def: true}), COLOR('dayColor', 'Couleur du jour', '#ffd43b'), COLOR('nightColor', 'Couleur de la nuit', '#1d2333'), PALETTE_OPT]},
        moongrid: {icon: '🌕', label: 'Calendrier des lunes (les phases de chaque jour d’une année)', group: 'Climat et ciel', render: moongrid, legend: 'bottom', sample: sampleMoon,
            help: 'Une année, un mois par ligne, un jour par case : la Lune telle qu’on la voyait, de la nouvelle lune à la pleine lune. Les pleines lunes ont un cadre épais ; les dates du tableau (une naissance, un mariage) sont entourées. Calculé sur l’ordinateur.',
            grids: [{key: 'marks', label: 'Les dates à marquer', cols: [C('date', 'Date (1880-05-03)'), C('label', 'Ce qui s’est passé')]}],
            options: [C('year', 'Année', 'number', {min: 1583, max: 2200}), C('tz', 'Heure', 'select', {choices: [['', 'Heure légale (France)'], ['utc', 'Heure TU']]}), COLOR('litColor', 'Couleur de la Lune', '#f5e6a8'), COLOR('darkColor', 'Couleur de l’ombre', '#2b3044'), COLOR('markColor', 'Couleur des dates marquées', '#d9480f')]},
        minard: {icon: '🎗', label: 'Carte figurative façon Minard (un ruban le long d’un trajet)', group: 'Récit', render: minard, noLegend: false, legend: 'bottom', sample: sampleMinard,
            help: 'Comme la célèbre carte de la campagne de Russie : un ruban suit un trajet sur la carte, sa largeur dit la quantité (des personnes, des biens) à chaque étape, l’aller et le retour en deux couleurs. Dessous, une deuxième mesure (une température, un âge) en courbe, reliée aux étapes.',
            grids: [{key: 'rows', label: 'Les étapes (dans l’ordre)', cols: [C('name', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('qty', 'Quantité', 'number'), C('temp', 'Deuxième mesure', 'number'), C('date', 'Date'), C('leg', 'Sens', 'select', {choices: [['', 'Aller'], ['back', 'Retour']]})]}],
            options: [C('label2', 'Nom de la deuxième mesure'), C('unit2', 'Unité de la deuxième mesure'), C('maxWidth', 'Largeur du ruban (px, vide = automatique)', 'number', {min: 4, max: 90}), C('names', 'Écrire les lieux', 'check', {def: true}), C('qtyLabels', 'Écrire les quantités', 'check', {def: true}), C('chart', 'La courbe dessous', 'check', {def: true}),
                COLOR('goColor', 'Couleur de l’aller', '#d9b38c'), COLOR('backColor', 'Couleur du retour', '#1d1d1f'), COLOR('lineColor', 'Couleur de la courbe', '#2a6fdb'), C('source', 'Source')]},
        storyline: {icon: '〰', label: 'Fils de vies (les vies qui se croisent aux mêmes lieux)', group: 'Récit', render: storyline, noLegend: true, sample: sampleStory,
            help: 'Chaque personne est un fil qui court dans le temps ; les fils se rapprochent et avancent ensemble quand les personnes vivent au même lieu à la même époque, puis se séparent. Le nom du lieu est écrit sur chaque rencontre.',
            grids: [{key: 'rows', label: 'Les périodes', cols: [C('who', 'Qui'), C('from', 'De (année)', 'number'), C('to', 'À (année)', 'number'), C('place', 'Lieu')]}],
            options: [C('step', 'Pas de temps (années, vide = automatique)', 'number', {min: 1, max: 100}), C('solo', 'Montrer aussi les lieux d’une seule personne', 'check'), PALETTE_OPT]},
        annotline: {icon: '💬', label: 'Courbe annotée (des bulles sur les moments importants)', group: 'Récit', render: annotline, legend: 'bottom', sample: sampleAnnot,
            help: 'Une courbe qui raconte : des bulles posées sur les points choisis expliquent ce qui s’est passé (un hiver terrible, une guerre, un départ). Les bulles s’écrivent dans le tableau, ou d’un clic sur un point de l’aperçu. Le mode affiche la rend prête à imprimer.',
            grids: [{key: 'rows', label: 'Les points', cols: [C('x', 'X (année)'), C('value', 'Valeur', 'number'), C('series', 'Courbe (facultatif)')]}, {key: 'notes', label: 'Les bulles', cols: [C('x', 'X (année)'), C('text', 'Texte de la bulle'), C('side', 'Place', 'select', {choices: [['', 'Automatique'], ['up', 'En haut'], ['down', 'En bas']]})]}],
            options: [C('poster', 'Mode affiche', 'check'), C('dark', 'Affiche sombre', 'check', {def: true}), C('points', 'Montrer les points', 'check', {def: true}), COLOR('lineColor', 'Couleur de la courbe', '#2a6fdb'), COLOR('noteColor', 'Couleur des bulles', '#d9480f'), C('source', 'Source'), PALETTE_OPT]},
        hiveplot: {icon: '🐝', label: 'Réseau en ruche (des axes par catégorie)', group: 'Liens', render: hiveplot, noLegend: true, sample: sampleHive,
            help: 'Un réseau lisible même quand il est touffu : les points sont rangés sur 3 ou 4 axes selon leur catégorie, et le long de chaque axe selon leur valeur ; les liens sont des courbes d’un axe à l’autre. On voit quelles catégories se lient.',
            grids: [{key: 'nodes', label: 'Les points', cols: [C('name', 'Nom'), C('axis', 'Catégorie (axe)'), C('value', 'Valeur', 'number')]}, {key: 'edges', label: 'Les liens', cols: [C('from', 'De'), C('to', 'Vers'), C('weight', 'Poids', 'number')]}],
            options: [C('axes', 'Axes', 'select', {choices: [['', '4 axes'], ['3', '3 axes']]}), C('pos', 'Place sur l’axe', 'select', {choices: [['', 'Dans l’ordre des valeurs'], ['value', 'À l’échelle des valeurs']]}), C('labels', 'Écrire les noms', 'check', {def: true}), PALETTE_OPT]},
        edgebundle: {icon: '🕸', label: 'Liens en faisceaux (autour d’un cercle)', group: 'Liens', render: edgebundle, legend: 'bottom', sample: sampleBundle,
            help: 'Les points autour d’un cercle, rangés par groupe (« Côté père/MAZAUD ») ; les liens passent par le centre en suivant les groupes et se regroupent en faisceaux, comme des câbles. Les alliances entre familles sautent aux yeux.',
            grids: [{key: 'nodes', label: 'Les points', cols: [C('name', 'Nom'), C('group', 'Groupe (Côté père/MAZAUD)')]}, {key: 'edges', label: 'Les liens', cols: [C('from', 'De'), C('to', 'Vers')]}],
            options: [C('beta', 'Force des faisceaux', 'range', {unit: '%', min: 0, max: 100, step: 5, def: 85}), PALETTE_OPT]},
        eulerprop: {icon: '◐', label: 'Euler à la bonne taille (2 ou 3 ensembles)', group: 'Liens', render: eulerprop, legend: 'bottom', sample: sampleEuler,
            help: 'Des cercles dont l’aire est celle de chaque ensemble, et dont la partie commune a la taille des éléments partagés. Exact pour deux ensembles ; pour trois, la meilleure position trouvée, avec l’écart aux vrais nombres écrit dessous.',
            grids: [{key: 'rows', label: 'Les combinaisons', cols: [C('sets', 'Combinaison (A, B, A+B…)'), C('value', 'Combien (seulement celle-là)', 'number')]}],
            options: [COLOR('color1', 'Couleur du premier', ''), COLOR('color2', 'Couleur du deuxième', ''), COLOR('color3', 'Couleur du troisième', ''), PALETTE_OPT]},
        clusterheat: {icon: '🧬', label: 'Carte de chaleur triée (lignes et colonnes regroupées)', group: 'Chiffres', render: clusterheat, legend: 'bottom', sample: sampleHeat,
            help: 'Un tableau coloré dont les lignes et les colonnes sont rangées pour mettre côte à côte celles qui se ressemblent (classification hiérarchique), avec les arbres des ressemblances sur le côté et en haut. Les blocs apparaissent.',
            grids: [{key: 'rows', label: 'Les cases', cols: [C('row', SENS('Ligne', 'row')), C('col', 'Colonne'), C('value', 'Valeur', 'number')]}],
            options: [C('norm', 'Comparer', 'select', {choices: [['', 'Les valeurs telles quelles'], ['row', 'Chaque ligne à sa moyenne'], ['col', 'Chaque colonne à sa moyenne']]}), C('linkage', 'Regroupement', 'select', {choices: [['', 'Moyen'], ['complete', 'Complet'], ['single', 'Simple']]}),
                C('sortRows', 'Ranger les lignes', 'check', {def: true}), C('sortCols', 'Ranger les colonnes', 'check', {def: true}), C('dendro', 'Arbres des ressemblances', 'check', {def: true}), C('numbers', 'Écrire les nombres (quand il y a la place)', 'check'), COLOR('lowColor', 'Couleur des petites valeurs', '#f7fbff'), COLOR('highColor', 'Couleur des grandes valeurs', '#08306b')]},
        kdecontour: {icon: '⛰', label: 'Courbes de niveau de densité (nuage de points)', group: 'Chiffres', render: kdecontour, noLegend: true, sample: sampleKde,
            help: 'Pour un nuage de points trop serré : la densité est lissée (noyau gaussien) et tracée en courbes de niveau, comme le relief d’une carte ; chaque courbe entoure une part des points. Pour la carte, voir « Courbes de niveau (où les événements se serrent) ».',
            grids: [{key: 'rows', label: 'Les points', cols: [C('x', 'X', 'number'), C('y', 'Y', 'number')]}],
            options: [C('levels', SENS('Courbes', 'contours'), 'range', {min: 2, max: 10, def: 5}), C('bw', 'Lissage', 'range', {min: .2, max: 4, step: .1, def: 1}), C('fill', 'Remplir entre les courbes', 'check', {def: true}), C('points', 'Montrer les points', 'check', {def: true}), C('xLabel', 'Nom de X'), C('yLabel', 'Nom de Y'), COLOR('color', 'Couleur', '#6a4c93')]},
        fanchart: {icon: '🌫', label: 'Incertitude en dégradé (estimation et ses intervalles)', group: 'Chiffres', render: fanchart, legend: 'bottom', sample: sampleFan,
            help: 'Une estimation avec son incertitude : les intervalles à 50, 80 et 95 % en bandes de plus en plus pâles (éventail), ou en dégradé continu. Les valeurs connues en trait plein. Pour une population estimée, une date incertaine, une projection.',
            grids: [{key: 'rows', label: 'Les points', cols: [C('x', 'X (année)'), C('actual', 'Valeur connue', 'number'), C('value', 'Estimation', 'number'), C('lo50', '50 % : bas', 'number'), C('hi50', '50 % : haut', 'number'), C('lo80', '80 % : bas', 'number'), C('hi80', '80 % : haut', 'number'), C('lo95', '95 % : bas', 'number'), C('hi95', '95 % : haut', 'number')]}],
            options: [C('style', 'Dessin', 'select', {choices: [['', 'Bandes (éventail)'], ['gradient', 'Dégradé continu']]}), C('dash', 'Estimation en pointillés', 'check', {def: true}), C('unit', 'Unité'), COLOR('bandColor', 'Couleur de l’incertitude', '#2a6fdb'), COLOR('lineColor', 'Couleur de l’estimation', '#1d1d1f'), COLOR('actualColor', 'Couleur des valeurs connues', '#d9480f')]},
        sparktable: {icon: '📈', label: 'Tableau à mini-courbes (une ligne, une petite courbe, une flèche)', group: 'Chiffres', render: sparktable, noLegend: true, sample: sampleSpark,
            help: 'Un tableau où chaque ligne a sa petite courbe (le plus haut en vert, le plus bas en rouge), sa dernière valeur, une petite barre pour comparer les tailles et une flèche de tendance (↑ ↗ → ↘ ↓).',
            grids: [{key: 'rows', label: 'Les lignes', cols: [C('name', 'Nom'), C('values', 'Valeurs dans l’ordre (3 5 8 6…)')]}],
            options: [C('sort', 'Ordre', 'select', {choices: [['', 'Comme le tableau'], ['last', 'Dernière valeur'], ['trend', 'Tendance'], ['name', 'Nom']]}), C('unit', 'Unité'), COLOR('lineColor', 'Couleur des courbes', '#4e79a7'), COLOR('upColor', 'Couleur de la hausse', '#2e7d4f'), COLOR('downColor', 'Couleur de la baisse', '#c0392b'), COLOR('barColor', 'Couleur des barres', '#9aa3b5')]},
        voronoitree: {icon: '⬡', label: 'Mosaïque de Voronoï (des cases à la taille de chaque poids)', group: 'Chiffres', render: voronoitree, legend: 'bottom', sample: sampleVoro,
            help: 'Un cercle (ou un carré, un hexagone) découpé en cases de formes libres, chacune de l’aire de son poids : comme un treemap, mais organique. La couleur suit le groupe.',
            grids: [{key: 'rows', label: 'Les cases', cols: [C('name', 'Nom'), C('weight', 'Poids', 'number'), C('group', 'Groupe (couleur)')]}],
            options: [C('shape', 'Forme', 'select', {choices: [['', 'Cercle'], ['square', 'Carré'], ['hexagon', 'Hexagone']]}), C('labels', 'Écrire les noms', 'check', {def: true}), COLOR('lineColor', 'Couleur des bords', '#ffffff'), PALETTE_OPT]},
        starglyphs: {icon: '✴', label: 'Étoiles de comparaison (une petite toile par élément)', group: 'Chiffres', render: starglyphs, noLegend: true, sample: sampleStars,
            help: 'Une petite étoile (radar) par élément, toutes côte à côte avec les mêmes branches : la forme de chacune se compare d’un coup d’œil. La clé, en haut, nomme les branches et leur maximum.',
            grids: [{key: 'rows', label: 'Les valeurs', cols: [C('item', 'Élément'), C('measure', 'Mesure'), C('value', 'Valeur', 'number')]}],
            options: [C('scale', 'Échelle', 'select', {choices: [['', 'Chaque mesure à son maximum'], ['global', 'La même pour toutes']]}), C('cols', 'Étoiles par ligne (vide = automatique)', 'number', {min: 2, max: 8}), C('key', 'La clé en haut', 'check', {def: true}), C('byItem', 'Une couleur par élément', 'check'), COLOR('color', 'Couleur', '#e15759'), PALETTE_OPT]},
    };
    const APPS = {
        windrose: [['moves', '🧭 Les départs de la famille : de la naissance au décès (direction, distance en km)', windFrom], ['gens', '🧭 D’une génération à l’autre : du lieu de naissance du parent à celui de l’enfant', windFrom]],
        climograph: [['meteo', '🌦 La station la plus proche du lieu de la famille (Météo d’autrefois)', climFrom]],
        stripes: [['meteo', '🌦 La station la plus proche du lieu de la famille (Météo d’autrefois)', stripesFrom], ['clim:FR', '🌡 France (depuis 1750)', stripesFrom], ['clim:BE', '🌡 Belgique (depuis 1750)', stripesFrom], ['clim:CH', '🌡 Suisse (depuis 1750)', stripesFrom], ['clim:CET', '🌡 Angleterre (depuis 1659)', stripesFrom]],
        tempspiral: [['meteo', '🌦 La station la plus proche du lieu de la famille (Météo d’autrefois)', spiralFrom]],
        sunyear: [['tree', '🌳 Les lieux les plus notés de ma famille', sunFrom]],
        moongrid: [['tree', '🌳 L’année qui a le plus de naissances datées', moonFrom]],
        minard: [['tree', '🌳 La lignée paternelle, de lieu de naissance en lieu de naissance', minardFrom]],
        storyline: [['tree', '🌳 Mes ancêtres (4 générations) et leurs lieux', storyFrom]],
        annotline: [['all', '🌳 Les naissances de ma base, par décennie', annotFrom]],
        hiveplot: [['tree', '🌳 Mes ancêtres, par siècle de naissance', hiveFrom]],
        edgebundle: [['tree', '🌳 Mes ancêtres : mariages et filiations', bundleFrom]],
        eulerprop: [['all', '🌳 Ce que je sais des personnes de ma base', eulerFrom]],
        clusterheat: [['all', '🌳 Les lieux de ma base par époque', heatFrom]],
        kdecontour: [['all', '🌳 Naissance et âge au décès', kdeFrom]],
        fanchart: [['all', '🌳 L’âge au décès selon l’époque de naissance', fanFrom]],
        sparktable: [['all', '🌳 Les naissances, nom par nom', sparkFrom]],
        voronoitree: [['all', '🌳 Les noms de famille de ma base', voroFrom]],
        starglyphs: [['all', '🌳 Les familles de ma base', starsFrom]],
    };
    Object.entries(NEW).forEach(([k, kind]) => {
        const s0 = kind.sample; kind.sample = () => (k === 'minard' || k === 'annotline' ? s0() : withSaved(k, s0()));
        Object.assign(kind, {vector: true, noCrit: true, app: appOf(k, APPS[k] || [])});
        if (k === 'minard') { const hb = HB(); if (hb?.options) kind.options = [...kind.options, ...hb.options({defs: MDEFS})]; if (GC()?.remember) kind.render = GC().remember(minard); }
        kind.afterDraw = (prev, api) => { if (k === 'minard') HB()?.bind?.(prev, api); if (k === 'annotline') annotClick(prev, api); keep(k, api); };
        if (!K[k]) K[k] = kind;
    });
    lorenzGeneric();

    /* ═════════ 💬 une bulle d'un clic sur un point (pas en mode consultation ni pour un invité du wifi) ═════════ */
    function annotClick(prev, api) {
        if (kiosk() || prev._ppAnnot) return; prev._ppAnnot = true;
        prev.addEventListener('click', e => {
            const p = e.target.closest?.('[data-pp-pt]'); prev.querySelector('.pp-pop')?.remove(); if (!p || kiosk()) return;
            const x = p.getAttribute('data-x'), box = document.createElement('div'); box.className = 'pp-pop';
            box.innerHTML = `<label>${esc(i18n('Texte de la bulle'))} (${esc(x)})<input type="text" maxlength="160" data-pp-text></label><div class="pp-pop-b"><button type="button" class="button small" data-pp-add>${esc(i18n('＋ Ajouter la bulle'))}</button><button type="button" class="button small secondary" data-pp-x>${esc(i18n('Annuler'))}</button></div>`;
            const r = prev.getBoundingClientRect(), q = p.getBoundingClientRect(); box.style.left = `${Math.max(0, Math.min(r.width - 250, q.left - r.left - 100))}px`; box.style.top = `${q.bottom - r.top + 6}px`;
            if (getComputedStyle(prev).position === 'static') prev.style.position = 'relative'; prev.appendChild(box); box.querySelector('input').focus();
            box.addEventListener('click', ev => { ev.stopPropagation(); if (ev.target.closest('[data-pp-x]')) box.remove(); if (ev.target.closest('[data-pp-add]')) { const t = box.querySelector('input').value.trim(); if (t) { const s = api.spec(); s.notes = [...(Array.isArray(s.notes) ? s.notes : []), {x, text: t, side: ''}]; api.changed(); } box.remove(); } });
            box.addEventListener('keydown', ev => { if (ev.key === 'Enter') box.querySelector('[data-pp-add]').click(); if (ev.key === 'Escape') box.remove(); });
        });
    }
    if (typeof document !== 'undefined') {
        const css = `.pp-pop{position:absolute;z-index:30;width:min(250px,calc(100% - 8px));box-sizing:border-box;background:var(--white,#fff);color:var(--ink,#111);border:2px solid var(--ink,#111);border-radius:0;box-shadow:4px 4px 0 var(--blue,#2b59c3);padding:8px 10px;font-size:13px}
.pp-pop label{display:block;overflow-wrap:anywhere}.pp-pop input{display:block;width:100%;box-sizing:border-box;margin-top:4px;border:2px solid var(--ink,#111);border-radius:0;padding:4px}.pp-pop-b{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}.pp-pop .button{border-radius:0}
[data-theme="dark"] .pp-pop{background:var(--card-bg,#1c1f24);color:var(--ink,#eee)}[data-theme="dark"] .pp-pop input{background:#111418;color:#eee;border-color:#eee}`;
        const put = () => { if (document.getElementById('pp-css') || !document.head) return; const st = document.createElement('style'); st.id = 'pp-css'; st.textContent = css; document.head.appendChild(st); };
        if (document.head) put(); else document.addEventListener?.('DOMContentLoaded', put);
    }
    ext.diagramPousses = {KINDS: Object.keys(NEW), sunTimes, offsetOf, moonElong, moonDay, lens, distFor, eulerLayout, regionAreas, hclust, voronoiTreemap, polyArea, shapeOf, trendOf, iso, basis, ymd, dirOf};
})();
