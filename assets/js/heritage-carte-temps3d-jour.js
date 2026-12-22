/* LCNDA — 🖌 Carte à dessiner : ⏱️ TEMPS AU JOUR PRÈS (fonction 33 de docs/design/cartes-separees-qgis.html).
 *  L'animation « par année » reste celle de heritage-carte-libre-outils.js ; ici, un curseur par siècle, année, mois, jour ou heure.
 *  spec.time = {on, unit: 'siecle'|'annee'|'mois'|'jour'|'heure', from, to, at (numéros de cran, entiers), step, mode: 'cumul'|'window',
 *               window (crans), flou: 'cercle'|'cacher'|'comme', vers (± années de « vers »), ouvert (années de « avant » / « après »), trajet}
 *  UNE DATE EST UN INTERVALLE, jamais un jour inventé : « 1850 » = du 1er janvier au 31 décembre 1850 ; « mars 1850 » = tout mars ;
 *  « vers 1850 » = 1850 ± 5 ans (réglable) ; « entre 1840 et 1850 » ; « avant 1850 » ; « floréal an XII » = ses 30 jours. Un point est
 *  SÛR quand tout son intervalle est passé (ou dans la fenêtre), POSSIBLE quand une partie seulement : cercle en pointillé (réglable).
 *  Les dates républicaines : le lecteur de l'app (LCNDA_SHEET.readActDate, LCNDA_APP.calendarYmdToJdn), rien de recopié d'autre.
 *  Chargé à la demande par heritage-carte-calculs.js (aussi avant de dessiner une carte enregistrée qui s'en sert : crochet « prepare »).
 *  Essai : tests/test-carte-calculs-3d.js. */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {}, C = () => ext.carteLibre, O = () => ext.carteLibreOutils, SH = () => root.LCNDA_SHEET;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const num = (v, d = 0) => (v !== '' && v !== null && v !== undefined && Number.isFinite(+v) ? +v : d);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, num(v, a)));
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();

    /* ═════════════ les jours (calendrier grégorien) ═════════════ */
    const jdn = (y, m, d) => { const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3; return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045; };
    const ymd = j => { const a = j + 32044, b = Math.floor((4 * a + 3) / 146097), c = a - Math.floor(146097 * b / 4), d = Math.floor((4 * c + 3) / 1461), e = c - Math.floor(1461 * d / 4), m = Math.floor((5 * e + 2) / 153); return {y: 100 * b + d - 4800 + Math.floor(m / 10), m: m + 3 - 12 * Math.floor(m / 10), d: e - Math.floor((153 * m + 2) / 5) + 1}; };
    const daysIn = (y, m) => jdn(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 1) - jdn(y, m, 1);
    const H = 24; // tout est compté en heures depuis le jour julien 0 : [début, fin[

    /* ═════════════ les crans : siècle, année, mois, jour, heure ═════════════ */
    const UNITS = [['siecle', 'Siècle'], ['annee', 'Année'], ['mois', 'Mois'], ['jour', 'Jour'], ['heure', 'Heure']];
    const isUnit = u => UNITS.some(x => x[0] === u);
    /** le cran n° i → [début, fin[ en heures */
    function slot(unit, i) {
        if (unit === 'siecle') return [jdn((i - 1) * 100 + 1, 1, 1) * H, jdn(i * 100 + 1, 1, 1) * H];
        if (unit === 'annee') return [jdn(i, 1, 1) * H, jdn(i + 1, 1, 1) * H];
        if (unit === 'mois') { const y = Math.floor(i / 12), m = i - y * 12 + 1; return [jdn(y, m, 1) * H, (jdn(y, m, 1) + daysIn(y, m)) * H]; }
        if (unit === 'jour') return [i * H, (i + 1) * H];
        return [i, i + 1];
    }
    /** le cran où tombe une heure */
    function slotAt(unit, h) {
        const {y, m} = ymd(Math.floor(h / H));
        if (unit === 'siecle') return Math.floor((y - 1) / 100) + 1; if (unit === 'annee') return y; if (unit === 'mois') return y * 12 + m - 1;
        return unit === 'jour' ? Math.floor(h / H) : Math.floor(h);
    }
    const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
    const roman = n => { let o = ''; for (const [v, s] of [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { o += s; n -= v; } return o; };
    /** le cran en toutes lettres ; o = {cal, double} : le calendrier choisi pour la carte (jour et heure) */
    function slotLabel(unit, i, o = {}) {
        if (unit === 'siecle') return i > 0 && i < 40 ? T('{r}ᵉ siècle', {r: roman(i)}).replace(/^Iᵉ/, 'Iᵉʳ') : String(i);
        if (unit === 'annee') return O()?.yearLabel ? O().yearLabel(i, o) : String(i);
        if (unit === 'mois') { const y = Math.floor(i / 12); return `${T(MOIS[i - y * 12])} ${y}`; }
        const j = unit === 'jour' ? i : Math.floor(i / H), g = ymd(j), base = O()?.fmtDate ? O().fmtDate(g, o) : `${g.d === 1 ? '1er' : g.d} ${T(MOIS[g.m - 1])} ${g.y}`;
        return `${T(JOURS[j % 7])} ${base}${unit === 'heure' ? ', ' + T('{h} h', {h: i - j * H}) : ''}`;
    }

    /* ═════════════ une date écrite → son intervalle ═════════════ */
    const day = (y, m, d) => ({a: jdn(y, m, d) * H, b: (jdn(y, m, d) + 1) * H, prec: 'jour'});
    const month = (y, m) => ({a: jdn(y, m, 1) * H, b: (jdn(y, m, 1) + daysIn(y, m)) * H, prec: 'mois'});
    const year = y => ({a: jdn(y, 1, 1) * H, b: jdn(y + 1, 1, 1) * H, prec: 'annee'});
    const REP = /\b(vend|brum|frim|niv|pluv|vent|germ|flor|prai|mess|ther|fruc|jours? compl|sans-?cul)/;
    const romanN = s => { if (/^\d+$/.test(s)) return +s; const V = {i: 1, v: 5, x: 10}; let t = 0; for (let i = 0; i < s.length; i++) t += V[s[i]] < (V[s[i + 1]] || 0) ? -V[s[i]] : V[s[i]]; return t; };
    /** « an XII », « floréal an XII » : du premier au dernier jour (le jour exact passe par le lecteur de l'app) */
    function republican(s) {
        const m = s.match(/^(?:([a-z' ]+?)\s+)?(?:de l')?an\s+([ivx]+|\d{1,2})$/); if (!m) return null;
        const an = romanN(m[2]); if (!(an >= 1 && an <= 14)) return null;
        const S = SH(), first = (y, mo) => { const j = A().calendarYmdToJdn?.('republican', y, mo, 1); if (j) return j; if (!S?.readActDate) return 0; const NM = ['vendémiaire', 'brumaire', 'frimaire', 'nivôse', 'pluviôse', 'ventôse', 'germinal', 'floréal', 'prairial', 'messidor', 'thermidor', 'fructidor'], r = S.readActDate(`1 ${NM[mo - 1]} an ${y}`); return r?.y ? jdn(r.y, r.m, r.d) : 0; };
        const len = y => ([3, 7, 11].includes(y) ? 366 : 365);
        if (!m[1]) { const j = first(an, 1); return j ? {a: j * H, b: (j + len(an)) * H, prec: 'annee', rep: true} : null; }
        if (!REP.test(m[1])) return null;
        const keys = ['vend', 'brum', 'frim', 'niv', 'pluv', 'vent', 'germ', 'flor', 'prai', 'mess', 'ther', 'fruc'], k = keys.findIndex(x => m[1].startsWith(x)); if (k < 0) return null;
        const j = first(an, k + 1); return j ? {a: j * H, b: (j + 30) * H, prec: 'mois', rep: true} : null;
    }
    /** une date simple, sans « vers » ni « entre » */
    function plain(s, raw) {
        let m;
        if ((m = s.match(/^(-?\d{1,4})-(\d{1,2})-(\d{1,2})(?:[t ](\d{1,2})(?:[:h](\d{2}))?.*)?$/)) || (m = s.match(/^(-?\d{1,4})-(\d{1,2})$/))) {
            const y = +m[1], mo = +m[2], d = +(m[3] || 0); if (mo > 12 || d > 31) return null; if (!mo) return year(y); if (!d) return month(y, mo); if (d > daysIn(y, mo)) return null;
            const D = day(y, mo, d); return m[4] !== undefined && +m[4] < 24 ? {a: D.a + +m[4], b: D.a + +m[4] + 1, prec: 'heure'} : D;
        }
        // « 12 mars 1916 à 14 h 30 », « 12/03/1916 14:30 » : l'heure à part
        const t = s.match(/^(.*\d{3,4})\s*,?\s*(?:a\s+)?(\d{1,2})\s*(?:h|:|heures?)\s*(\d{2})?(?:\s*(?:min|:\d\d)?)?$/); if (t && +t[2] < 24) { const D = plain(t[1].trim(), t[1].trim()); return D?.prec === 'jour' ? {a: D.a + +t[2], b: D.a + +t[2] + 1, prec: 'heure'} : D; }
        const rp = republican(s); if (rp) return rp;
        if ((m = s.match(/^(\d{3,4})$/))) return year(+m[1]);
        if ((m = s.match(/^(\d{3})\ds$/))) return {a: jdn(+m[1] * 10, 1, 1) * H, b: jdn(+m[1] * 10 + 10, 1, 1) * H, prec: 'periode'};
        if ((m = s.match(/^(?:au |le )?([ivx]+)(?:e|eme|er) s(?:iecle|\.)?$/))) { const [a, b] = slot('siecle', romanN(m[1])); return {a, b, prec: 'periode'}; }
        const r = SH()?.readActDate?.(raw ?? s); if (!r || r.error || !r.y) return null;
        if (r.kind) return null;
        if (r.d) return {...day(r.y, r.m, r.d), ...(r.rep ? {rep: true} : {})};
        return r.m ? month(r.y, r.m) : year(r.y);
    }
    const EN = [[/^(?:abt|about|est|cal|ca|circa|c|env|environ|vers|~|≈)\.?\s*/, 'vers'], [/^(?:bef|before|avant|av)\.?\s+/, 'avant'], [/^(?:aft|after|apres|ap|depuis|from)\.?\s+/, 'apres'], [/^(?:to|jusqu'en|jusqu'au|jusqu'a)\s+/, 'avant']];
    /** le texte d'une date → {a, b (heures), prec, flou: true si ce n'est qu'un ordre d'idée, sens} ou null. opt = {vers, ouvert} en années */
    function parseSpan(text, opt = {}) {
        if (typeof text === 'number') return Number.isInteger(text) && text > 0 && text < 3000 ? year(text) : null;
        const raw0 = String(text ?? '').trim().slice(0, 120), doubt = /\?\s*\)?$/.test(raw0), raw = raw0.replace(/[\s?()]+$/, ''), s = fold(raw).replace(/[()]/g, '').replace(/,/g, ''); if (!s) return null;
        if (doubt && !EN.some(([re]) => re.test(s))) { const v = parseSpan(raw, opt); return v && !v.flou ? parseSpan('vers ' + raw, opt) : v; } // « 1850 ? » : un doute, comme « vers »
        const vers = clamp(opt.vers ?? 5, 0, 50), open = clamp(opt.ouvert ?? 10, 1, 200), addY = (h, n) => { const g = ymd(Math.floor(h / H)); return jdn(g.y + n, g.m, Math.min(g.d, daysIn(g.y + n, g.m))) * H; }; let m;
        if ((m = s.match(/^(?:entre|bet|between|de|du|from)\.?\s+(.+?)\s+(?:et|and|a|au|to)\s+(.+)$/)) || (m = s.match(/^(\d{3,4})\s*[-–/]\s*(\d{4})$/))) {
            const p = plain(m[1]), q = plain(m[2]); if (p && q && q.b > p.a) return {a: p.a, b: q.b, prec: 'periode', flou: true, sens: /^(de|du|from) /.test(s) ? 'duree' : 'entre'};
            return null;
        }
        for (const [re, k] of EN) { if (!re.test(s)) continue; const p = plain(s.replace(re, '').trim()); if (!p) return null;
            if (k === 'vers') { const big = p.prec === 'annee' || p.prec === 'periode', w = p.prec === 'mois' ? 90 * H : 15 * H; return {a: big ? addY(p.a, -vers) : p.a - w, b: big ? addY(p.b, vers) : p.b + w, prec: 'periode', flou: true, sens: 'vers', rep: p.rep}; }
            return k === 'avant' ? {a: addY(p.a, -open), b: p.a, prec: 'periode', flou: true, sens: 'avant'} : {a: p.b, b: addY(p.b, open), prec: 'periode', flou: true, sens: 'apres'} /* jamais « sûr » : on ne sait pas quand */; }
        return plain(s, raw);
    }
    /** l'intervalle d'un élément de la carte : ce qui est écrit d'abord (« vers 1850 » ne devient jamais 1850), puis la date enregistrée */
    const memo = new WeakMap();
    const DATE_KEYS = /^(date|date_text|date_texte|quand|when|jour|datetime|timestamp|time)$/i;
    function spanOf(p, opt = {}) {
        if (!p || typeof p !== 'object') return null;
        const ck = `${opt.vers ?? 5}|${opt.ouvert ?? 10}`, hit = memo.get(p); if (hit && hit.k === ck) return hit.v;
        let v = null; const cand = [p._dateText, p.date_text, p.date, p._date];
        Object.keys(p).forEach(k => { if (DATE_KEYS.test(k)) cand.push(p[k]); });
        for (const c of cand) { if (c == null || c === '') continue; v = parseSpan(c, opt); if (v) break; }
        // une heure dans sa propre colonne
        if (v?.prec === 'jour') { const hk = Object.keys(p).find(k => /^(heure|hour|hour_text|heure_acte)$/i.test(k)), hm = hk && String(p[hk]).match(/^(\d{1,2})\s*(?:h|:|$)/); if (hm && +hm[1] < 24) v = {...v, a: v.a + +hm[1], b: v.a + +hm[1] + 1, prec: 'heure'}; }
        if (!v) { const y = num(p._year ?? p.year ?? p.annee, 0); if (y > 0 && y < 3000 && Number.isInteger(y)) v = year(y); }
        memo.set(p, {k: ck, v}); return v;
    }
    /** où en est un intervalle au cran affiché : 'sur' | 'possible' | 'non' */
    function stateAt(span, t) {
        const [s0, s1] = slot(t.unit, t.at);
        if (t.mode === 'window') { const w0 = slot(t.unit, t.at - Math.max(1, Math.round(num(t.window, 1))) + 1)[0]; if (span.b <= w0 || span.a >= s1) return 'non';
            // une période qui a vraiment duré (« de 1914 à 1918 ») couvre le cran ; sinon il faut que toute la date tienne dedans
            return span.sens === 'duree' ? 'sur' : span.a >= w0 && span.b <= s1 ? 'sur' : 'possible'; }
        if (span.a >= s1) return 'non'; if (span.sens === 'apres') return 'possible'; return span.b <= s1 || span.sens === 'duree' ? 'sur' : 'possible';
    }
    const active = spec => (spec?.time?.on && isUnit(spec.time.unit) ? spec.time : null);
    /** l'étendue des dates des calques, en crans */
    function rangeOf(fcs, unit, opt = {}) {
        let a = Infinity, b = -Infinity, n = 0; const prec = {heure: 0, jour: 0, mois: 0, annee: 0, periode: 0};
        for (const fc of fcs) for (const f of fc?.features || []) { const s = spanOf(f.properties, opt); if (!s) continue; n++; prec[s.prec]++; if (s.sens !== 'avant' && s.a < a) a = s.a; if (s.sens !== 'apres' && s.b > b) b = s.b; }
        if (!n || !Number.isFinite(a) || !Number.isFinite(b)) return null;
        return {from: slotAt(unit, a), to: slotAt(unit, b - 1), n, prec};
    }
    /** le cran conseillé : le plus fin que la moitié des dates permet, avec au plus 5 000 crans */
    function bestUnit(fcs) {
        const r = rangeOf(fcs, 'jour'); if (!r) return 'annee'; const p = r.prec, n = r.n, span = r.to - r.from + 1;
        if (p.heure >= n / 2 && span <= 200) return 'heure'; if ((p.heure + p.jour) >= n / 2 && span <= 5000) return 'jour';
        if ((p.heure + p.jour + p.mois) >= n / 2 && span / 30 <= 5000) return 'mois'; return span > 365 * 700 ? 'siecle' : 'annee';
    }

    /* ═════════════ les crochets du moteur ═════════════ */
    const RINGS = 3000; let hiddenRings = 0; // au-delà, le dessin rame : le reste est compté et dit
    let live = null; const seen = new Map(); // seen : ce que le dernier dessin a montré, calque par calque (cercles, trajet, comptes)
    const timeNow = (spec, tool) => { const t = active(spec); return t ? {...t, at: tool && live != null ? live : num(t.at, t.to)} : null; };
    function filter(fc, L, ctx) {
        const t = timeNow(ctx?.spec, ctx?.tool); if (!t || L.style?.noTime) return fc;
        const flou = [], sure = [], out = []; let undated = 0, any = false;
        for (const f of fc.features) { const s = spanOf(f.properties, t); if (!s) { undated++; out.push(f); continue; } any = true; const k = stateAt(s, t); if (k === 'non' || (k === 'possible' && t.flou === 'cacher')) continue; out.push(f); if (k === 'possible') flou.push(f); else if (f.geometry?.type === 'Point') sure.push([s.a, f.geometry.coordinates, s.prec]); }
        if (!any) return fc; // un fond de carte : jamais filtré
        seen.set(L.id, {name: L.name, flou, sure, n: out.length - undated, undated});
        return {...fc, features: out};
    }
    const centre = g => { if (!g) return null; if (g.type === 'Point') return g.coordinates; let b = [Infinity, Infinity, -Infinity, -Infinity]; const w = c => { if (typeof c?.[0] === 'number') { b = [Math.min(b[0], c[0]), Math.min(b[1], c[1]), Math.max(b[2], c[0]), Math.max(b[3], c[1])]; } else if (Array.isArray(c)) c.forEach(w); }; w(g.coordinates); return Number.isFinite(b[0]) ? [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2] : null; };
    const ringText = n => T('{n} dates imprécises n’ont pas leur cercle ({m} cercles au plus) : zoome ou filtre.', {n: n.toLocaleString('fr-FR'), m: RINGS.toLocaleString('fr-FR')});
    function overlay(spec, c) {
        const t = timeNow(spec, c.tool); if (!t) { seen.clear(); hiddenRings = 0; return ''; }
        const th = c.th || {}, ink = th.ink || '#222', bg = th.bg || '#fff', o = spec.calendar || {}, sz = Math.max(15, Math.min(26, c.W / 36));
        let out = '', flouN = 0, rings = 0, missed = 0; const ids = new Set((spec.layers || []).filter(L => L.visible !== false).map(L => L.id));
        for (const [id, S] of seen) { if (!ids.has(id)) continue; flouN += S.flou.length;
            if (t.trajet && S.sure.length > 1) { const pts = S.sure.slice().sort((x, y) => x[0] - y[0]).filter(x => x[2] === 'jour' || x[2] === 'heure').map(x => c.pr.p(x[1][0], x[1][1])); if (pts.length > 1) out += `<polyline points="${pts.map(q => q.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${esc(th.acc || '#d7301f')}" stroke-width="2" stroke-linejoin="round" stroke-dasharray="7 4" data-ct-trajet="1"/>`; }
            if (t.flou !== 'comme') { const done = new Set(); S.flou.forEach(f => { const q0 = centre(f.geometry); if (!q0) return; const q = c.pr.p(q0[0], q0[1]), k = q.map(v => Math.round(v)).join(); if (done.has(k) || q[0] < -10 || q[1] < -10 || q[0] > c.W + 10 || q[1] > c.H + 10) return; if (rings >= RINGS) { missed++; return; } rings++; done.add(k); out += `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="9.5" fill="${esc(bg)}" fill-opacity=".45" stroke="${esc(ink)}" stroke-width="1.3" stroke-dasharray="3 2.5" data-ct-flou="1"/>`; }); } }
        hiddenRings = missed;
        const font = c.fontStack ? c.fontStack(th.font) : 'Georgia,serif', y = c.H - 72;
        out += `<g data-ct-at="${t.at}"><text x="24" y="${y}" font-family="${esc(font)}" font-size="${sz}" font-weight="800" fill="${esc(ink)}" fill-opacity=".7" stroke="${esc(bg)}" stroke-width="${(sz * .18).toFixed(1)}" paint-order="stroke">${esc(slotLabel(t.unit, t.at, o))}</text></g>`;
        if (flouN && t.flou !== 'comme') out += `<text x="24" y="${y + 15}" font-family="system-ui,sans-serif" font-size="9.5" fill="${esc(ink)}" opacity=".8">${esc(T('Cercle en pointillé : date imprécise, l’événement a pu avoir lieu à ce moment ou non.'))}</text>`;
        if (missed) out += `<text x="24" y="${y + 28}" font-family="system-ui,sans-serif" font-size="9.5" font-weight="700" fill="${esc(ink)}" data-ct-manque="${missed}">⚠ ${esc(ringText(missed))}</text>`;
        return out;
    }

    /* ═════════════ la fenêtre et le curseur ═════════════ */
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const optH = (v, l, cur) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(l)}</option>`;
    const pc = (p, m) => `<span class="q3-pc"><b>✓</b> ${esc(T(p))} · <i>✗</i> ${esc(T(m))}</span>`;
    async function datedData(tool) { const s = tool.spec(), out = []; for (const L of s.layers) { if (L.visible === false || !['source', 'points', 'heat', 'hex'].includes(L.type)) continue; const fc = tool.dataOf(L.id) || await Promise.resolve(tool.load(L.id)).catch(() => null); if (fc?.features?.some(f => spanOf(f.properties))) out.push(fc); } return out; }
    async function openTime(tool) {
        if (tool.ro || kiosk()) { A().toast?.(T('Mode consultation : rien ne peut être modifié.')); return null; }
        const fcs = await datedData(tool); if (!fcs.length) { A().toast?.(T('Aucune date dans les calques visibles : rien à animer.')); return null; }
        const t0 = tool.spec().time || {}, unit0 = isUnit(t0.unit) && t0.on ? t0.unit : bestUnit(fcs);
        const helps = {siecle: ['voir les grands mouvements', 'cache les détails'], annee: ['le bon choix pour une généalogie', 'pas de jour ni de mois'], mois: ['une guerre, une épidémie', 'les dates « 1850 » restent possibles toute l’année'], jour: ['suivre un régiment jour après jour', 'il faut des dates complètes'], heure: ['une bataille, un voyage', 'il faut l’heure dans les données']};
        const body = `<p class="cl-mini" data-ct-sum aria-live="polite"></p>
            <fieldset class="q3-opts"><legend>${esc(T('Le curseur avance par'))}</legend>${UNITS.map(([k, l]) => `<label class="q3-opt"><input type="radio" name="unit" value="${k}"${k === unit0 ? ' checked' : ''}><b>${esc(T(l))}</b>${pc(...helps[k])}</label>`).join('')}</fieldset>
            <fieldset class="q3-opts"><legend>${esc(T('Dates imprécises (« vers 1850 », « 1850 » seul…)'))}</legend>
              <label class="q3-opt"><input type="radio" name="flou" value="cercle"${(t0.flou || 'cercle') === 'cercle' ? ' checked' : ''}><b>${esc(T('Les montrer avec un cercle en pointillé'))}</b>${pc('on voit ce qui est sûr et ce qui est possible', 'un peu plus chargé')}</label>
              <label class="q3-opt"><input type="radio" name="flou" value="cacher"${t0.flou === 'cacher' ? ' checked' : ''}><b>${esc(T('Attendre d’en être sûr'))}</b>${pc('rien de douteux à l’écran', 'un point peut paraître tard')}</label>
              <label class="q3-opt"><input type="radio" name="flou" value="comme"${t0.flou === 'comme' ? ' checked' : ''}><b>${esc(T('Comme les autres'))}</b>${pc('plus simple à regarder', 'on ne voit plus le doute')}</label></fieldset>
            <details class="q3-adv"><summary>${esc(T('⚙️ Réglages avancés ▸'))}</summary><div class="clo-grid">
              <label>${esc(T('Ce qu’on voit'))}<select name="mode">${optH('cumul', T('Tout jusqu’à ce moment'), t0.mode || 'cumul')}${optH('window', T('Seulement les derniers crans'), t0.mode)}</select></label>
              <label>${esc(T('Nombre de derniers crans'))}<input type="number" name="window" min="1" max="1000" value="${esc(num(t0.unit ? t0.window : 1, 1))}"></label>
              <label>${esc(T('Avancer de … crans à la fois'))}<input type="number" name="step" min="1" max="1000" value="${esc(num(t0.unit ? t0.step : 1, 1))}"></label>
              <label>${esc(T('« Vers 1850 » veut dire à … ans près'))}<input type="number" name="vers" min="0" max="50" value="${esc(num(t0.vers, 5))}"></label>
              <label>${esc(T('« Avant » et « après » : … ans'))}<input type="number" name="ouvert" min="1" max="200" value="${esc(num(t0.ouvert, 10))}"></label></div>
              <label class="cl-chk"><input type="checkbox" name="trajet"${t0.trajet ? ' checked' : ''}> ${esc(T('Relier les points dans l’ordre des dates (un trajet) : seulement ceux datés au jour près'))}</label></details>`;
        const val = n => D.el.querySelector(`[name="${n}"]:checked`)?.value ?? D.el.querySelector(`[name="${n}"]`)?.value;
        const read = () => ({unit: D.el.querySelector('[name="unit"]:checked').value, flou: D.el.querySelector('[name="flou"]:checked').value, mode: val('mode'), window: clamp(D.el.querySelector('[name="window"]').value, 1, 1000), step: clamp(D.el.querySelector('[name="step"]').value, 1, 1000), vers: clamp(D.el.querySelector('[name="vers"]').value, 0, 50), ouvert: clamp(D.el.querySelector('[name="ouvert"]').value, 1, 200), trajet: D.el.querySelector('[name="trajet"]').checked});
        const D = O().dlg(T('⏱️ Temps au jour près'), body, {wide: true, ok: T('Animer'), onOk: () => {
            const v = read(), r = rangeOf(fcs, v.unit, v); if (!r) throw new Error(T('Aucune date lisible.')); if (r.to - r.from > 400000) throw new Error(T('Trop de crans ({n}) : choisis un cran plus grand.', {n: (r.to - r.from).toLocaleString('fr-FR')}));
            const s = tool.spec(); live = null; s.time = {...v, on: true, from: r.from, to: Math.max(r.to, r.from + 1), at: r.from}; tool.set(s);
            const text = T('⏱️ Le curseur est sous la carte (▶ pour lire)'); if (A().undoToast) A().undoToast(text, {undo: () => tool.el.querySelector('[data-cl-cmd="undo"]')?.click()}); else A().toast?.(text); return true;
        }});
        if (!D) return null;
        const sum = () => { const v = read(), r = rangeOf(fcs, v.unit, v), p = r?.prec, out = D.el.querySelector('[data-ct-sum]'); if (!r) { out.textContent = T('Aucune date lisible.'); return; }
            const fin = p.heure + p.jour, imp = p.mois + p.annee + p.periode;
            out.textContent = T('{n} dates, de « {a} » à « {b} » : {j} au jour près, {i} moins précises.', {n: r.n, a: slotLabel(v.unit, r.from), b: slotLabel(v.unit, r.to), j: fin, i: imp}) + (['jour', 'heure'].includes(v.unit) && fin < r.n / 2 ? ' ⚠ ' + T('Peu de dates sont complètes : par année ou par mois, la carte sera plus juste.') : ''); };
        D.el.addEventListener('change', sum); sum(); return D;
    }
    const reduce = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('a11y-calm'); } catch (_) { return false; } };
    let timer = 0;
    const halt = () => { clearInterval(timer); timer = 0; };
    function bar(tool) {
        const spec = tool.spec(), t = active(spec); let el = tool.el.querySelector('.ct-time');
        if (!t) { el?.remove(); if (el) halt(); live = null; return; }
        const at = live ?? num(t.at, t.from), o = spec.calendar || {}, sig = [t.unit, t.from, t.to, t.step, t.mode, t.window, o.cal, o.double].join('|');
        const paint = () => { el.querySelector('[data-ct-lab]').textContent = slotLabel(t.unit, live ?? num(tool.spec().time?.at, at), o); let n = 0, f = 0, u = 0; for (const S of seen.values()) { n += S.n; f += S.flou.length; u += S.undated; }
            el.querySelector('[data-ct-cnt]').textContent = T('{s} sûrs · {p} possibles', {s: n - f, p: f}) + (u ? ' · ' + T('{n} sans date', {n: u}) : '') + (hiddenRings ? ' · ⚠ ' + ringText(hiddenRings) : ''); };
        if (el && el.dataset.sig === sig) { const r = el.querySelector('[data-ct-range]'); if (document.activeElement !== r) r.value = at; r.setAttribute('aria-valuetext', slotLabel(t.unit, at, o)); el.querySelector('[data-ct-play]').textContent = timer ? '⏸' : '▶'; paint(); return; }
        if (!el) { el = document.createElement('div'); el.className = 'clo-time ct-time'; el.dataset.uiOff = '1'; el.dataset.noDirty = '1'; /* regarder un autre jour n’est pas une saisie à perdre */ el.setAttribute('role', 'group'); el.setAttribute('aria-label', T('Temps au jour près')); tool.el.querySelector('[data-cl-map]').insertAdjacentElement('afterend', el); }
        el.dataset.sig = sig;
        el.innerHTML = `<button type="button" class="cl-tb" data-ct-play aria-label="${esc(T('Lire / arrêter'))}">▶</button><button type="button" class="cl-ib" data-ct-go="-1" aria-label="${esc(T('Cran d’avant'))}">◀</button>
            <input type="range" min="${t.from}" max="${t.to}" step="1" value="${at}" data-ct-range aria-label="${esc(T('Moment'))}"><button type="button" class="cl-ib" data-ct-go="1" aria-label="${esc(T('Cran d’après'))}">▶</button>
            <b class="clo-ylab" data-ct-lab></b><span class="cl-mini" data-ct-cnt aria-live="off"></span>
            ${tool.ro ? '' : `<button type="button" class="cl-tb" data-ct-set>⚙️ ${esc(T('Régler'))}</button><button type="button" class="cl-ib" data-ct-off aria-label="${esc(T('Arrêter l’animation'))}" title="${esc(T('Arrêter l’animation'))}">×</button>`}`;
        const range = el.querySelector('[data-ct-range]'), show = v => { live = clamp(v, t.from, t.to); range.value = live; tool.drawMap(); };
        const commit = v => { if (tool.ro) return; const s = tool.spec(); if (!s.time) return; s.time.at = v; live = null; tool.set(s); };
        range.addEventListener('input', () => show(+range.value)); range.addEventListener('change', () => commit(+range.value));
        el.querySelectorAll('[data-ct-go]').forEach(b => b.addEventListener('click', () => { halt(); const v = clamp((live ?? num(tool.spec().time.at, t.from)) + b.dataset.ctGo * Math.max(1, num(t.step, 1)), t.from, t.to); show(v); commit(v); }));
        el.querySelector('[data-ct-play]').addEventListener('click', () => {
            if (timer) { halt(); commit(live ?? +range.value); bar(tool); return; }
            let v = live ?? num(tool.spec().time.at, t.from); if (v >= t.to) v = t.from; const st = Math.max(1, num(t.step, 1));
            timer = setInterval(() => { if (!tool.el.isConnected) { halt(); return; } v = Math.min(t.to, v + st); if (v >= t.to) halt(); show(v); if (v >= t.to) commit(v); }, reduce() ? 1200 : 350); show(v);
        });
        el.querySelector('[data-ct-set]')?.addEventListener('click', () => { halt(); openTime(tool); });
        el.querySelector('[data-ct-off]')?.addEventListener('click', () => { halt(); live = null; const s = tool.spec(); s.time = {...(s.time || {}), on: false}; tool.set(s); });
        paint();
    }
    function install() {
        const CL = C(); if (!CL?.addHook || install.done) return; install.done = true;
        CL.addHook('filter', filter); CL.addHook('overlay', overlay); if (typeof document !== 'undefined') CL.addHook('draw', bar);
    }
    const api = {jdn, ymd, slot, slotAt, slotLabel, parseSpan, spanOf, stateAt, rangeOf, bestUnit, filter, overlay, openTime, UNITS, active, install, H, seen};
    ext.carteTempsJour = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
    install();
})();
